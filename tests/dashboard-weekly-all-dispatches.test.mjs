import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
test('historico completo incorpora despachos viejos por fecha, expande el inicio y termina en el ultimo real',async()=>{
 const db=await database({through:'202612020010_weekly_all_dispatches.sql'});
 try{
  await actor(db,'admin');
  const report=async()=>(await db.query('select commercial_dashboard_weekly_all_dispatches() r')).rows[0].r;
  assert.deepEqual(await report(),[]);
  const customer=(await db.query('select save_dairy_customer(null,null,$1) id',[{name:'Cliente',active:true}])).rows[0].id;
  async function save(date,count){return (await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:date,destination:'customer',customer_id:customer,provolone_count:count,provolone_kg:null,parmesan_count:1,parmesan_kg:null,portion_count:0,portion_kg:null}])).rows[0].id;}
  await save('2026-11-27',3);let rows=await report();assert.equal(rows.length,1);assert.equal(rows[0].period_start,'2026-11-27');
  await save('2025-10-03',8);rows=await report();assert.equal(rows[0].period_start,'2025-10-03');assert.equal(rows[0].provolone_count,'8');assert.equal(rows.at(-1).period_end,'2026-11-27');
  await save('2025-10-02',4);rows=await report();assert.equal(rows[0].provolone_count,'12');assert.equal(rows[0].parmesan_count,'2');
  assert.equal(rows.reduce((sum,row)=>sum+BigInt(row.provolone_count),0n),15n);
  const deleted=await save('2027-01-01',100);await db.query('select delete_dairy_dispatch_row($1,1)',[deleted]);
  assert.equal((await report()).at(-1).period_end,'2026-11-27');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(report,e=>e.code==='42501');}
 }finally{await db.close();}
});
