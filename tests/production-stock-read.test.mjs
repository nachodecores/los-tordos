import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {hasPermission} from '../src/lib/auth/permissions.mjs';

test('Produccion consulta stock sin obtener permisos de ajuste ni financieros',async()=>{
 const db=await database({through:'202612110006_production_stock_read.sql'});
 try{
  await actor(db,'admin');
  await db.query("select initialize_dairy_stock('2020-01-01',100,50,$1)",[randomUUID()]);
  await db.exec('reset role');
  await db.query("update staff_profiles set roles=array['produccion'] where id=$1",[ids.reparto]);
  await actor(db,'reparto');
  assert.equal(hasPermission(['produccion'],'dairy_stock.read'),true);
  const stock=(await db.query('select get_dairy_stock() r')).rows[0].r;
  assert.equal(stock.provolone,'100');assert.equal(stock.parmesan,'50');
  const access=(await db.query("select private.has_access('production.manage') manage,private.has_access('costs.manage') costs,private.has_access('dispatches.deliver') deliver")).rows[0];
  assert.deepEqual(access,{manage:false,costs:false,deliver:false});
  await assert.rejects(()=>db.query("select initialize_dairy_stock('2020-01-01',1,1,$1)",[randomUUID()]),e=>e.code==='42501');
  await assert.rejects(()=>db.query("select commercial_dashboard_unit_costs('2020-01-01')"),e=>e.code==='42501');
  await actor(db,'cobranzas');
  await assert.rejects(()=>db.query('select get_dairy_stock()'),e=>e.code==='42501');
 }finally{await db.close();}
});
