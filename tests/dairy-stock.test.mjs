import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
let db;
const date='2020-12-04';
before(async()=>{db=await database({through:'202612040001_dairy_stock_ledger.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});
afterEach(async()=>{await db.exec('rollback');});
async function stock(){return (await db.query('select public.get_dairy_stock() s')).rows[0].s;}
async function opening(provo=100,parme=20,key=randomUUID()){await db.query('select initialize_dairy_stock($1,$2,$3,$4)',[date,provo,parme,key]);}
async function production(day,provo=18,parme=4,id=null,version=null){return (await db.query('select save_production_batch($1,$2,$3) id',[id,version,{elaboration_date:day,milk_liters:'1000',provolone_count:provo,parmesan_count:parme,comment:null}])).rows[0].id;}
async function dispatch(day,provo=2,parme=1,id=null,version=null,key=randomUUID(),destination='consumption'){return (await db.query('select save_dairy_dispatch($1,$2,$3,$4) id',[id,version,key,{dispatch_date:day,destination,customer_id:null,provolone_count:provo,provolone_kg:null,parmesan_count:parme,parmesan_kg:null,portion_count:0,portion_kg:null}])).rows[0].id;}
async function rejects(fn,code){await db.exec('savepoint expected_error');await assert.rejects(fn,error=>error.code===code);await db.exec('rollback to savepoint expected_error');}
test('sin conteo no inventa cero; corte por fecha excluye altas historicas cargadas despues',async()=>{
 await production('2020-12-01');assert.equal((await stock()).provolone,null);
 await opening();await production('2020-12-03',50,10);await dispatch('2020-12-02',5,2);
 assert.equal((await stock()).provolone,'100');assert.equal((await stock()).parmesan,'20');
 await production('2020-12-05');await dispatch('2020-12-06');
 assert.equal((await stock()).provolone,'116');assert.equal((await stock()).parmesan,'23');
});
test('dia del conteo exige clasificacion explicita, admite corregirla y audita',async()=>{
 const old=await production(date,18,4);await opening();const later=await production(date,20,5);
 let s=await stock();assert.equal(s.pending_count,2);assert.equal(s.provolone,'100');
 await db.query('select classify_dairy_stock_cutoff($1,$2,false,0)',['production',old]);
 await db.query('select classify_dairy_stock_cutoff($1,$2,true,0)',['production',later]);
 s=await stock();assert.equal(s.pending_count,0);assert.equal(s.provolone,'120');
 await rejects(()=>db.query('select classify_dairy_stock_cutoff($1,$2,false,0)',['production',later]),'40001');
 await db.query('select classify_dairy_stock_cutoff($1,$2,false,1)',['production',later]);assert.equal((await stock()).provolone,'100');
 assert.equal((await db.query("select count(*)::int n from access_audit where action='dairy_stock.cutoff_classified'")).rows[0].n,3);
});
test('correcciones, cambio de fecha y bajas revierten exactamente una vez',async()=>{
 await opening();const id=await production('2020-12-05');
 await production('2020-12-05',25,6,id,1);assert.equal((await stock()).provolone,'125');
 await production('2020-12-03',25,6,id,2);assert.equal((await stock()).provolone,'100');
 await production('2020-12-06',20,4,id,3);assert.equal((await stock()).provolone,'120');
 await db.query('select delete_production_batch($1,4)',[id]);assert.equal((await stock()).provolone,'100');
 const key=randomUUID();const d=await dispatch('2020-12-05',8,2,null,null,key);
 await dispatch('2020-12-05',8,2,null,null,key);assert.equal((await stock()).provolone,'92');
 await dispatch('2020-12-05',10,3,d,1,key);assert.equal((await stock()).provolone,'90');
 await db.query('select delete_dairy_dispatch_row($1,2)',[d]);assert.equal((await stock()).provolone,'100');
});
test('despacho completo e internos restan; eliminacion devuelve todas las hormas',async()=>{
 await opening();await dispatch('2020-12-05',5,1,null,null,randomUUID(),'portioning');await dispatch('2020-12-05',7,2,null,null,randomUUID(),'melting');
 assert.equal((await stock()).provolone,'88');
 const rows=(await db.query("select id,version from dairy_dispatches where dispatch_date='2020-12-05' and deleted_at is null")).rows;
 await db.query("select delete_dairy_dispatch('2020-12-05',$1)",[JSON.stringify(rows)]);assert.equal((await stock()).provolone,'100');
});
test('ajustes permiten negativos, son idempotentes y se rectifican sin borrar historia',async()=>{
 await opening(2,1);const key=randomUUID();
 const add=()=>db.query('select add_dairy_stock_adjustment($1,-5,0,$2,$3)',[date,'Consumo socios',key]);
 await add();await add();assert.equal((await stock()).provolone,'-3');
 await rejects(()=>db.query('select add_dairy_stock_adjustment($1,2,0,$2,$3)',[date,'Otro motivo',key]),'22023');
 await db.query('select add_dairy_stock_adjustment($1,4,2,$2,$3)',[date,'Compra a terceros',randomUUID()]);
 assert.equal((await stock()).provolone,'1');assert.equal((await stock()).parmesan,'3');
 await rejects(()=>db.query("select add_dairy_stock_adjustment('2020-12-03',1,0,'Fuera de corte',$1)",[randomUUID()]),'22023');
});
test('conteo inicial no se pisa, valida reintentos y permisos RLS/RPC',async()=>{
 const key=randomUUID();await opening(10,2,key);await opening(10,2,key);
 await rejects(()=>opening(10,2),'23505');
 for(const role of ['reparto','cobranzas']){
  await actor(db,role);await rejects(()=>stock(),'42501');await rejects(()=>opening(),'42501');
  await rejects(()=>db.query('select * from dairy_stock_movements'),'42501');
  await rejects(()=>db.query('select add_dairy_stock_adjustment($1,1,0,$2,$3)',[date,'Compra',randomUUID()]),'42501');
  await rejects(()=>db.query('select classify_dairy_stock_cutoff($1,$2,true,0)',['production',randomUUID()]),'42501');
 }
 await actor(db,'admin');await rejects(()=>db.query("delete from dairy_stock_movements"),'42501');
 await db.exec('reset role;set role anon');await rejects(()=>stock(),'42501');
});
test('migracion conserva antecedentes y no cuenta dos veces al corregirlos',async()=>{
 const previous=await database({through:'202612030001_production_comment.sql'});
 try{
  await actor(previous,'admin');
  const data={elaboration_date:'2020-12-03',milk_liters:'1000',provolone_count:18,parmesan_count:4};
  const id=(await previous.query('select save_production_batch(null,null,$1) id',[data])).rows[0].id;
  await previous.exec('reset role');await previous.exec(await readFile(new URL('../supabase/migrations/202612040001_dairy_stock_ledger.sql',import.meta.url),'utf8'));
  await actor(previous,'admin');await previous.query('select initialize_dairy_stock($1,100,20,$2)',[date,randomUUID()]);
  await previous.query('select save_production_batch($1,1,$2)',[id,{...data,provolone_count:25}]);
  assert.equal((await previous.query('select get_dairy_stock() s')).rows[0].s.provolone,'100');
  await previous.query('select save_production_batch($1,2,$2)',[id,{...data,elaboration_date:'2020-12-05',provolone_count:25}]);
  assert.equal((await previous.query('select get_dairy_stock() s')).rows[0].s.provolone,'125');
 }finally{await previous.close();}
});
test('historial pagina sin duplicados y fecha futura no altera stock actual',async()=>{
 await opening();await production('2099-12-05',10,2);assert.equal((await stock()).provolone,'100');
 await db.query("select add_dairy_stock_adjustment($1,1,0,'Compra',gen_random_uuid()) from generate_series(1,55)",[date]);
 const first=await stock();assert.equal(first.movements.length,50);assert.equal(first.provolone,'155');
 const second=(await db.query('select get_dairy_stock($1) s',[first.movements.at(-1).id])).rows[0].s;
 assert.equal(second.movements.length,6);assert.ok(second.movements.every(row=>!first.movements.some(other=>other.id===row.id)));
});
