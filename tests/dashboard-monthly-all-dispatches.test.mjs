import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
test('kg mensuales incluyen todo el historico de despachos y preservan pesos desconocidos',async()=>{
 const db=await database({through:'202612020011_monthly_all_dispatches.sql'});
 try{
  await actor(db,'admin');
  const report=async()=>(await db.query('select commercial_dashboard_monthly_all_dispatches() r')).rows[0].r;
  assert.deepEqual(await report(),[]);
  const customer=(await db.query('select save_dairy_customer(null,null,$1) id',[{name:'Cliente',active:true}])).rows[0].id;
  async function save(data){return (await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:'2025-10-03',destination:'customer',customer_id:customer,provolone_count:2,provolone_kg:'10.125',parmesan_count:1,parmesan_kg:'5.250',portion_count:0,portion_kg:null,...data}])).rows[0].id;}
  await save({dispatch_date:'2026-11-27',provolone_kg:null,parmesan_kg:'2'});
  await save({});await save({destination:'portioning',customer_id:null,provolone_kg:'3.875',parmesan_count:0,parmesan_kg:null});
  const deleted=await save({dispatch_date:'2027-01-01'});await db.query('select delete_dairy_dispatch_row($1,1)',[deleted]);
  let rows=await report();assert.equal(rows[0].month,'2025-10-01');assert.equal(rows.at(-1).month,'2026-11-01');assert.equal(rows.at(-1).period_end,'2026-11-27');
  assert.equal(rows[0].provolone_kg,'14.000');assert.equal(rows[0].total_kg,'19.250');
  assert.equal(rows[1].total_kg,'0');assert.equal(rows.at(-1).provolone_kg,null);assert.equal(rows.at(-1).total_kg,null);assert.equal(rows.at(-1).pending_weights,'1');
  await save({dispatch_date:'2026-11-25',provolone_kg:'1.500',parmesan_count:0,parmesan_kg:null});
  rows=await report();assert.equal(rows.at(-1).total_kg,'3.500');assert.equal(rows.at(-1).pending_weights,'1');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(report,e=>e.code==='42501');}
 }finally{await db.close();}
});
