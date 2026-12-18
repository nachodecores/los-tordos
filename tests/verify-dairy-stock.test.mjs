import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';

test('verificación física: saldo intacto, evidencia persistente, reintentos y permisos',async()=>{
 const db=await database({through:'202612170002_verify_dairy_stock.sql'});
 try{
  await actor(db,'admin');
  await db.query("select initialize_dairy_stock('2020-01-01',100,50,$1)",[randomUUID()]);
  const key=randomUUID();
  const verify=()=>db.query('select verify_dairy_stock(100,50,$1) id',[key]);
  const first=await verify();assert.deepEqual(await verify(),first);
  let stock=(await db.query('select get_dairy_stock() s')).rows[0].s;
  assert.equal(stock.provolone,'100');assert.equal(stock.parmesan,'50');
  assert.equal(stock.movements.length,1);assert.equal(stock.movements[0].source_type,'verification');
  assert.equal(stock.movements[0].verified_provolone,'100');assert.equal(stock.movements[0].actor_name,'admin');
  await assert.rejects(()=>db.query('select verify_dairy_stock(99,50,$1)',[randomUUID()]),e=>e.code==='40001');
  await db.query("select add_dairy_stock_adjustment('2020-01-02',1,0,'Compra', $1)",[randomUUID()]);
  await assert.rejects(()=>db.query('select verify_dairy_stock(100,50,$1)',[randomUUID()]),e=>e.code==='40001');
  await verify(); // El reintento de una validación existente no crea otra ni revalida un saldo posterior.
  stock=(await db.query('select get_dairy_stock() s')).rows[0].s;assert.equal(stock.provolone,'101');
  await db.exec('reset role');await db.query("update staff_profiles set roles=array['produccion'] where id=$1",[ids.reparto]);
  for(const role of ['reparto','cobranzas']){
   await actor(db,role);
   await assert.rejects(()=>db.query('select verify_dairy_stock(101,50,$1)',[randomUUID()]),e=>e.code==='42501');
   await assert.rejects(()=>db.query('select * from dairy_stock_movements'),e=>e.code==='42501');
  }
 }finally{await db.close();}
});

test('no valida sin conteo inicial ni con movimientos del corte pendientes',async()=>{
 const db=await database({through:'202612170002_verify_dairy_stock.sql'});
 try{
  await actor(db,'admin');
  await assert.rejects(()=>db.query('select verify_dairy_stock(0,0,$1)',[randomUUID()]),e=>e.code==='22023');
  await db.query("select initialize_dairy_stock('2020-01-01',100,50,$1)",[randomUUID()]);
  await db.query('select save_production_batch(null,null,$1)',[{elaboration_date:'2020-01-01',milk_liters:'1000',provolone_count:18,parmesan_count:4}]);
  await assert.rejects(()=>db.query('select verify_dairy_stock(100,50,$1)',[randomUUID()]),e=>e.code==='22023');
 }finally{await db.close();}
});
