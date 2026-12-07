import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
let db;
before(async()=>{db=await database({through:'202612070001_completed_dispatch_stock.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');await db.query("select initialize_dairy_stock('2020-12-04',100,20,$1)",[randomUUID()]);});
afterEach(async()=>{await db.exec('rollback');});
async function stock(before=null){return (await db.query('select get_dairy_stock($1) s',[before])).rows[0].s;}
async function dispatch(date='2020-12-05',provo=5,parme=2){return (await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,false) id',[randomUUID(),{dispatch_date:date,destination:'consumption',customer_id:null,provolone_count:provo,provolone_kg:null,parmesan_count:parme,parmesan_kg:null,portion_count:0,portion_kg:null}])).rows[0].id;}
async function deliver(id,value=true){const row=(await db.query('select version from dairy_dispatches where id=$1',[id])).rows[0];await db.query('select set_dairy_dispatch_delivery($1,$2,$3)',[id,row.version,value]);}
const dispatches=s=>s.movements.filter(row=>row.source_type==='dispatch');
test('solo descuenta al entregar todas las filas y muestra una fila con la suma',async()=>{
 const a=await dispatch(),b=await dispatch('2020-12-05',7,3);
 await deliver(a);let s=await stock();assert.equal(s.provolone,'100');assert.equal(dispatches(s).length,0);
 await deliver(b);s=await stock();assert.equal(s.provolone,'88');assert.equal(s.parmesan,'15');assert.equal(dispatches(s).length,1);assert.equal(dispatches(s)[0].provolone_delta,'-12');assert.equal(dispatches(s)[0].parmesan_delta,'-5');
 await deliver(a,false);s=await stock();assert.equal(s.provolone,'100');assert.equal(dispatches(s).length,0);
 await deliver(a);assert.equal((await stock()).provolone,'88');
});
test('agregar fila pendiente reabre todo; corregir y eliminar no duplica descuentos',async()=>{
 const a=await dispatch();await deliver(a);assert.equal((await stock()).provolone,'95');
 const b=await dispatch('2020-12-05',3,1);assert.equal((await stock()).provolone,'100');await deliver(b);
 const row=(await db.query('select * from dairy_dispatches where id=$1',[a])).rows[0];
 await db.query('select save_dairy_dispatch_with_delivery($1,$2,$3,$4,true)',[a,row.version,randomUUID(),{dispatch_date:'2020-12-05',destination:'consumption',customer_id:null,provolone_count:9,provolone_kg:null,parmesan_count:4,parmesan_kg:null,portion_count:0,portion_kg:null}]);
 let s=await stock();assert.equal(s.provolone,'88');assert.equal(dispatches(s).length,1);
 const current=(await db.query('select version from dairy_dispatches where id=$1',[a])).rows[0];await db.query('select delete_dairy_dispatch_row($1,$2)',[a,current.version]);
 s=await stock();assert.equal(s.provolone,'97');assert.equal(dispatches(s)[0].provolone_delta,'-3');
 const rows=(await db.query("select id,version from dairy_dispatches where deleted_at is null")).rows;await db.query("select delete_dairy_dispatch('2020-12-05',$1)",[JSON.stringify(rows)]);
 s=await stock();assert.equal(s.provolone,'100');assert.equal(dispatches(s).length,0);
});
test('corte del conteo inicial se clasifica en bloque con control de version',async()=>{
 const a=await dispatch('2020-12-04'),b=await dispatch('2020-12-04',3,1);await deliver(a);await deliver(b);
 let s=await stock();assert.equal(s.provolone,'100');assert.equal(s.pending_count,1);assert.equal(dispatches(s).length,1);
 const cut=s.cutoff.find(row=>row.source_type==='dispatch');assert.equal(cut.provolone_delta,'-8');
 await db.query("select classify_dairy_stock_cutoff('dispatch',$1,true,$2)",[cut.source_id,cut.version]);
 s=await stock();assert.equal(s.provolone,'92');assert.equal(s.pending_count,0);assert.equal(s.cutoff.find(row=>row.source_type==='dispatch').version,2);
 await db.exec('savepoint stale');await assert.rejects(()=>db.query("select classify_dairy_stock_cutoff('dispatch',$1,false,$2)",[cut.source_id,cut.version]),e=>e.code==='40001');await db.exec('rollback to savepoint stale');
});
test('agrupar antes de paginar no divide despachos ni muestra filas historicas o futuras como saldo actual',async()=>{
 const old=await dispatch('2020-12-03');await deliver(old);
 for(let i=0;i<52;i++){const id=await dispatch('2020-12-05',1,0);await deliver(id);}
 for(let i=0;i<51;i++)await db.query("select add_dairy_stock_adjustment('2020-12-05',1,0,'Compra',gen_random_uuid())");
 const future=await dispatch('2099-12-05');await deliver(future);
 const first=await stock(),second=await stock(first.movements.at(-1).id);
 assert.equal(first.provolone,'99');assert.equal(first.movements.length,50);assert.equal(second.movements.length,3);
 assert.equal(dispatches({...first,movements:[...first.movements,...second.movements]}).length,2);
 assert.equal(dispatches(second)[0].provolone_delta,'-52');
});
test('mantiene entradas de elaboracion y permisos del stock',async()=>{
 await db.query('select save_production_batch(null,null,$1)',[{elaboration_date:'2020-12-05',milk_liters:'1000',provolone_count:18,parmesan_count:4,comment:null}]);
 assert.equal((await stock()).provolone,'118');
 await actor(db,'reparto');await assert.rejects(()=>stock(),e=>e.code==='42501');
});
