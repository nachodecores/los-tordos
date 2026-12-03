import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
test('serie semanal termina en ultimo despacho real y conserva ceros intermedios',async()=>{
 const db=await database({through:'202612020009_weekly_last_dispatch.sql'});
 try{
  await actor(db,'admin');
  const customer=(await db.query('select save_dairy_customer(null,null,$1) id',[{name:'Cliente',active:true}])).rows[0].id;
  const report=async(start='2026-11-01',end='2026-12-31')=>(await db.query('select commercial_dashboard_weekly_dispatches($1,$2) r',[start,end])).rows[0].r;
  assert.deepEqual(await report(),[]);
  async function save(date,count=2,portion=0){return (await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:date,destination:'customer',customer_id:customer,provolone_count:count,provolone_kg:null,parmesan_count:0,parmesan_kg:null,portion_count:portion,portion_kg:null}])).rows[0].id;}
  await save('2026-11-02');await save('2026-11-20',5);
  const removed=await save('2026-12-20');await db.query('select delete_dairy_dispatch_row($1,1)',[removed]);
  let rows=await report();assert.equal(rows.at(-1).week_start,'2026-11-16');assert.equal(rows.at(-1).period_end,'2026-11-20');assert.equal(rows.at(-1).provolone_count,'5');
  assert.ok(rows.some(row=>row.week_start==='2026-11-09'&&row.provolone_count==='0'));
  assert.equal((await report('2026-11-01','2026-11-10')).at(-1).period_end,'2026-11-02');
  assert.deepEqual(await report('2026-12-01','2026-12-31'),[]);
  await save('2026-11-27',0,3);rows=await report();assert.equal(rows.at(-1).period_end,'2026-11-27');assert.equal(rows.at(-1).provolone_count,'0');
 }finally{await db.close();}
});
