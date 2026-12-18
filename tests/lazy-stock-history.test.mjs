import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';

test('consulta resumida conserva saldo y permisos sin devolver historial',async()=>{
 const db=await database({through:'202612170003_lazy_stock_history.sql'});
 try{
  await actor(db,'admin');
  await db.query("select initialize_dairy_stock('2020-01-01',100,50,$1)",[randomUUID()]);
  await db.query("select add_dairy_stock_adjustment('2020-01-02',2,3,'Compra', $1)",[randomUUID()]);
  const summary=(await db.query('select get_dairy_stock_snapshot(null,false) s')).rows[0].s;
  const full=(await db.query('select get_dairy_stock() s')).rows[0].s;
  assert.equal(summary.provolone,'102');assert.equal(summary.parmesan,'53');
  assert.deepEqual(summary.movements,[]);assert.equal(summary.history_loaded,false);
  assert.equal(full.movements.length,1);assert.equal(full.history_loaded,true);
  assert.deepEqual({...summary,movements:full.movements,history_loaded:true},full);
  await actor(db,'reparto');
  await assert.rejects(()=>db.query('select get_dairy_stock_snapshot(null,false)'),error=>error.code==='42501');
 }finally{await db.close();}
});
