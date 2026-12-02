import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {database,actor,ids} from './helpers/database.mjs';
import {portioningData} from '../src/lib/production/portioning-validation.mjs';
let db,products;
const base={portioning_date:'2026-11-30',cheese_type:'provolone',whole_count:3,input_kg:'12.500'};
const sample=()=>({...base,outputs:[{presentation:'fetas',product_id:products[0],package_count:15,output_kg:'6.600'},{presentation:'pedazo',product_id:products[1],package_count:13,output_kg:'5.720'}]});
async function makeProducts(connection){
 const ids=[];
 for(const [sku,name] of [['FETAS','Provo en fetas'],['PEDAZO','Provo en pedazo']])ids.push((await connection.query('select public.save_commercial_product(null,null,$1) id',[{sku,name,active:false}])).rows[0].id);
 return ids;
}
// Regresion del esquema 0002; la UI actual ya no pide producto.
before(async()=>{db=await database({through:'202611300002_portioning_presentations.sql'});await actor(db,'admin');products=await makeProducts(db);});
after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});afterEach(async()=>{await db.exec('rollback');});
async function save(data=sample(),id=null,version=null,key=randomUUID()) {return (await db.query('select public.save_portioning_batch($1,$2,$3,$4) id',[id,version,key,data])).rows[0].id;}
async function rejects(operation,code){await db.exec('savepoint expected_error');await assert.rejects(operation,error=>error.code===code);await db.exec('rollback to savepoint expected_error');}
test('suma ambas presentaciones y calcula merma exacta con productos historicos',async()=>{
 const id=await save(),row=(await db.query('select * from portioning_batches where id=$1',[id])).rows[0];
 assert.equal(row.package_count,28);assert.equal(row.output_kg,'12.320');assert.equal(row.loss_kg,'0.180');
 assert.equal(row.outputs[0].product_name,'Provo en fetas');assert.equal(row.outputs[1].product_id,products[1]);
 assert.equal((await db.query('select count(*)::int n from commercial_stock_accounts')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from dairy_dispatches')).rows[0].n,0);
});
test('acepta solo fetas o solo pedazo y no duplica reintentos',async()=>{
 for(const line of sample().outputs){const data={...base,outputs:[line]},key=randomUUID(),id=await save(data,null,null,key);assert.equal(await save(data,null,null,key),id);await rejects(()=>save({...data,whole_count:4},null,null,key),'22023');}
 assert.equal((await db.query('select count(*)::int n from portioning_batch_events')).rows[0].n,2);
});
test('rechaza producto inexistente, duplicados, vacios, metadatos inyectados y exceso de kilos total',async()=>{
 const data=sample();
 for(const outputs of [[],[data.outputs[0],data.outputs[0]],[data.outputs[0],{...data.outputs[1],product_id:products[0]}],[{...data.outputs[0],package_count:0}],[{...data.outputs[0],product_name:'Inyectado'}],[{...data.outputs[0],output_kg:'6.1234'}]])await rejects(()=>save({...base,outputs}),'22023');
 await rejects(()=>save({...base,outputs:[{...data.outputs[0],product_id:randomUUID()}]}),'23503');
 await rejects(()=>save({...data,input_kg:'10.000'}),'23514');
 assert.equal((await db.query('select count(*)::int n from portioning_batches')).rows[0].n,0);
});
test('editar mantiene nombres historicos, exige version y audita desglose antes/despues',async()=>{
 const id=await save();
 await db.query('select public.save_commercial_product($1,1,$2)',[products[0],{sku:'FETAS',name:'Nombre nuevo',active:false}]);
 await save({...sample(),outputs:[sample().outputs[0]]},id,1);
 await rejects(()=>save(sample(),id,1),'40001');
 const row=(await db.query('select * from portioning_batches where id=$1',[id])).rows[0];assert.equal(row.outputs[0].product_name,'Provo en fetas');assert.equal(row.package_count,15);
 const event=(await db.query("select before_data,after_data from portioning_batch_events where batch_id=$1 and event_type='updated'",[id])).rows[0];assert.equal(event.before_data.outputs.length,2);assert.equal(event.after_data.outputs.length,1);
 await db.query('select public.delete_portioning_batch($1,2)',[id]);await rejects(()=>save(sample(),id,3),'P0002');
});
test('RLS y RPC siguen reservadas a administracion activa',async()=>{
 const id=await save();
 for(const role of ['reparto','cobranzas']){await actor(db,role);assert.equal((await db.query('select * from portioning_batches')).rows.length,0);await rejects(()=>save(),'42501');await rejects(()=>db.query('select public.delete_portioning_batch($1,1)',[id]),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>save(),'42501');
 await actor(db,'admin');await rejects(()=>db.query("update portioning_batches set outputs='[]' where id=$1",[id]),'42501');
});
test('formulario acepta ambas o una y normaliza kilos sin pedir producto',()=>{
 const values={...base,fetas_product_id:products[0],fetas_count:'15',fetas_kg:'6,600',pedazo_product_id:products[1],pedazo_count:'13',pedazo_kg:'5.720'};
 const parse=data=>portioningData(new Map(Object.entries(data)));
 assert.equal(parse(values).outputs.length,2);assert.equal(parse(values).outputs[0].output_kg,'6.600');
 assert.equal(parse({...values,pedazo_count:'',pedazo_kg:''}).outputs.length,1);
 assert.equal(Object.hasOwn(parse(values).outputs[0],'product_id'),false);
 for(const data of [{...values,pedazo_count:''},{...values,input_kg:'12.000'},{...values,fetas_kg:'-1'},{...values,whole_count:'1.2'}])assert.throws(()=>parse(data));
});
test('migracion conserva registros anteriores sin inventar presentaciones',async()=>{
 const legacy=await database({through:'202611300001_portioning.sql'});
 try{
  await actor(legacy,'admin');const old={...base,package_count:28,output_kg:'12.320'};
  const id=(await legacy.query('select public.save_portioning_batch(null,null,$1,$2) id',[randomUUID(),old])).rows[0].id;
  await legacy.exec('reset role');await legacy.exec(await readFile(new URL('../supabase/migrations/202611300002_portioning_presentations.sql',import.meta.url),'utf8'));
  await actor(legacy,'admin');const row=(await legacy.query('select * from portioning_batches where id=$1',[id])).rows[0];assert.equal(row.outputs,null);assert.equal(row.package_count,28);assert.equal(row.output_kg,'12.320');assert.equal(row.version,1);
  const catalog=await makeProducts(legacy);await legacy.query('select public.save_portioning_batch($1,1,$2,$3)',[id,randomUUID(),{...base,outputs:[{presentation:'pedazo',product_id:catalog[1],package_count:28,output_kg:'12.320'}]}]);
  const event=(await legacy.query("select before_data from portioning_batch_events where batch_id=$1 and event_type='updated'",[id])).rows[0];assert.equal(event.before_data.outputs,null);
 }finally{await legacy.close();}
});
