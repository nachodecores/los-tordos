import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
let db;
before(async()=>{db=await database({through:'202612080001_monthly_costs.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});
afterEach(async()=>{await db.exec('rollback');});
async function costs(month='2020-12-01'){return (await db.query('select get_monthly_costs($1) data',[month])).rows[0].data;}
const row=(data,key)=>data.rows.find(r=>r.key===key);
async function save(data,key,{amount=null,override=false,validate=true}={}){
 const entry=row(data,key);
 return (await db.query('select save_monthly_cost($1,$2,$3,$4,$5,$6,$7) data',[data.month,key,entry.version,entry.fingerprint,override,amount,validate])).rows[0].data;
}
async function rejects(fn,code){await db.exec('savepoint invalid');await assert.rejects(fn,e=>e.code===code);await db.exec('rollback to savepoint invalid');}
async function production(date='2020-12-02',liters='1000'){
 return (await db.query('select save_production_batch(null,null,$1) id',[{elaboration_date:date,milk_liters:liters,provolone_count:18,parmesan_count:4,comment:null}])).rows[0].id;
}
async function dispatch(date){await db.query('select save_dairy_dispatch(null,null,$1,$2)',[randomUUID(),{dispatch_date:date,destination:'consumption',customer_id:null,provolone_count:1,provolone_kg:null,parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null}]);}
test('13 conceptos, defaults sin validar y compra sin importe inventado',async()=>{
 const data=await costs();assert.equal(data.rows.length,13);assert.equal(data.validated_count,0);assert.equal(data.missing_count,1);
 assert.equal(data.total,'130000.00');assert.equal(row(data,'purchases').amount,null);assert.equal(row(data,'assistant').amount,'60000.00');
 assert.ok(data.rows.every(r=>r.validated===false&&r.version===0));
});
test('calcula litros, elaboraciones y flete por fecha sin multiplicarlo por filas; excluye bajas y otros meses',async()=>{
 await production();await production('2020-12-03','800.125');const removed=await production('2020-12-04');await db.query('select delete_production_batch($1,1)',[removed]);
 await production('2020-11-30');await dispatch('2020-12-05');await dispatch('2020-12-05');await dispatch('2020-12-12');await dispatch('2021-01-02');
 const data=await costs();assert.equal(row(data,'milk').amount,'32402.25');assert.equal(row(data,'cheesemaker').amount,'5000.00');assert.equal(row(data,'freight').amount,'16000.00');
 assert.equal(data.total,'183402.25');
});
test('validar conserva responsable y cantidad; cambiar origen invalida automaticamente',async()=>{
 await production();let data=await costs();data=await save(data,'milk');assert.equal(row(data,'milk').validated,true);assert.equal(data.validated_count,1);assert.equal(row(data,'milk').validated_by_name,'admin');
 const stale=data;await production('2020-12-03');data=await costs();assert.equal(row(data,'milk').validated,false);assert.equal(row(data,'milk').amount,'36000.00');
 await rejects(()=>save(stale,'milk'),'40001');
 data=await save(data,'milk');assert.equal(row(data,'milk').validated,true);
});
test('correccion manual validada se conserva; permite volver al calculo; no copia ajustes a otro mes',async()=>{
 let data=await costs();data=await save(data,'milk',{amount:'12345',override:true});assert.equal(row(data,'milk').amount,'12345.00');assert.equal(row(data,'milk').validated,true);
 await production();data=await costs();assert.equal(row(data,'milk').amount,'12345.00');assert.equal(row(data,'milk').validated,true);assert.equal(row(data,'milk').suggested_amount,'18000.00');
 assert.equal(row(await costs('2021-01-01'),'milk').amount,'0.00');
 data=await save(data,'milk',{validate:false});assert.equal(row(data,'milk').manual,false);assert.equal(row(data,'milk').validated,false);assert.equal(row(data,'milk').amount,'18000.00');
 data=await save(data,'purchases',{amount:'0',override:true});assert.equal(row(data,'purchases').validated,true);assert.equal(data.missing_count,0);
});
test('control de version y validacion de importes; no valida un monto faltante',async()=>{
 const data=await costs();await save(data,'assistant');await rejects(()=>save(data,'assistant',{amount:'50000',override:true}),'40001');
 await rejects(()=>save(data,'purchases'),'22023');await rejects(()=>save(data,'gas',{amount:'-10',override:true}),'22023');
 await rejects(()=>costs('2020-12-02'),'22023');
});
test('tarifas futuras no alteran meses previos y las escrituras directas estan bloqueadas',async()=>{
 await production();await db.exec('reset role');await db.query("insert into cost_rates(concept_key,effective_month,amount) values('milk','2021-01-01',20)");
 await actor(db,'admin');assert.equal(row(await costs(),'milk').rate,'18.00');assert.equal(row(await costs('2021-01-01'),'milk').rate,'20.00');
 await rejects(()=>db.query("update cost_rates set amount=1"),'42501');
 await rejects(()=>db.query('select * from monthly_cost_entries'),'42501');
});
test('solo admin con sesion vigente puede leer o modificar costos',async()=>{
 const data=await costs();
 for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>costs(),'42501');await rejects(()=>save(data,'gas',{amount:'1',override:true}),'42501');}
 await actor(db,'admin');await db.exec('reset role');await db.query('delete from auth.sessions where user_id=$1',[ids.admin]);await actor(db,'admin');await rejects(()=>costs(),'42501');
});
