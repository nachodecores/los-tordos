import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';

test('historico de cantidades accesible a Logistica y Produccion sin abrir finanzas',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  for(const role of ['logistica','produccion']){
   await db.exec('reset role');
   await db.query('update staff_profiles set roles=$1 where id=$2',[[role],ids.reparto]);
   await actor(db,'reparto');
   for(const fn of ['commercial_dashboard_weekly_all_dispatches','commercial_dashboard_monthly_all_dispatches'])assert.deepEqual((await db.query(`select ${fn}() r`)).rows[0].r,[]);
   await assert.rejects(()=>db.query("select commercial_dashboard_weighted_prices('2020-01-01','2020-01-31')"),e=>e.code==='42501');
  }
  await actor(db,'cobranzas');
  await assert.rejects(()=>db.query('select commercial_dashboard_weekly_all_dispatches()'),e=>e.code==='42501');
 }finally{await db.close();}
});
