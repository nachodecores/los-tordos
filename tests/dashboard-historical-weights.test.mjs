import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {incomePeriod,shiftMonth} from '../src/lib/admin/dashboard.mjs';
test('selector de venta mensual admite cambio de anio, febrero y valores invalidos',()=>{
 assert.equal(shiftMonth('2026-01',-1),'2025-12');assert.equal(shiftMonth('2026-12',1),'2027-01');
 assert.equal(shiftMonth('0001-01',-1),null);
 const now=new Date('2026-12-02T12:00:00Z');
 assert.equal(incomePeriod({},now).month,'2026-12');
 assert.equal(incomePeriod({income_month:'2024-02'},now).end,'2024-02-29');
 assert.equal(incomePeriod({income_month:'invalid'},now).month,'2026-12');
 assert.equal(incomePeriod({income_month:'2026-01',ranking_month:'2025-01'},now).month,'2026-01');
});
test('peso historico pondera por hormas pesadas, ignora pesos faltantes y bajas',async()=>{
 const db=await database({through:'202612020012_historical_cheese_weights.sql'});
 try{
  await actor(db,'admin');
  const report=async()=>(await db.query('select commercial_dashboard_historical_weights() r')).rows[0].r;
  assert.equal((await report()).provolone_average_kg,null);
  async function save(date,count,kg,parmeKg){return (await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:date,destination:'consumption',customer_id:null,provolone_count:count,provolone_kg:kg,parmesan_count:parmeKg?1:0,parmesan_kg:parmeKg,portion_count:0,portion_kg:null}])).rows[0].id;}
  await save('2020-01-01',1,'10','6');await save('2026-12-01',3,'12','10');await save('2026-12-02',8,null,null);
  const removed=await save('2026-12-02',10,'100',null);await db.query('select delete_dairy_dispatch_row($1,1)',[removed]);
  const result=await report();assert.equal(result.provolone_average_kg,'5.500');assert.equal(result.provolone_weighed_count,'4');assert.equal(result.parmesan_average_kg,'8.000');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(report,e=>e.code==='42501');}
 }finally{await db.close();}
});
