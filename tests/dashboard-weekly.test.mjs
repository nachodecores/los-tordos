import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {dispatchTotals} from '../src/lib/production/dispatch-totals.mjs';
test('hormas semanales coinciden con totales de despachos, incluyen salidas internas y semanas vacias',async()=>{
 const db=await database({through:'202612020008_dashboard_weekly_dispatches.sql'});
 try{
  await actor(db,'admin');
  const customer=(await db.query('select save_dairy_customer(null,null,$1) id',[{name:'Cliente',active:true}])).rows[0].id;
  async function save(date,count,destination='customer'){
   return (await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:date,destination,customer_id:destination==='customer'?customer:null,provolone_count:count,provolone_kg:null,parmesan_count:1,parmesan_kg:null,portion_count:0,portion_kg:null}])).rows[0].id;
  }
  await save('2026-11-01',2);await save('2026-11-02',3,'portioning');await save('2026-11-08',4,'melting');await save('2026-11-09',5);
  const deleted=await save('2026-11-02',6);await db.query('select delete_dairy_dispatch_row($1,1)',[deleted]);
  const rows=(await db.query("select commercial_dashboard_weekly_dispatches('2026-11-01','2026-11-30') r")).rows[0].r;
  assert.deepEqual(rows.map(row=>row.provolone_count),['2','7','5','0','0','0']);
  assert.equal(rows[0].period_start,'2026-11-01');assert.equal(rows[0].period_end,'2026-11-01');
  assert.equal(rows[1].week_start,'2026-11-02');assert.equal(rows[1].period_end,'2026-11-08');
  const totals=dispatchTotals((await db.query("select * from dairy_dispatches where deleted_at is null and dispatch_date between '2026-11-01' and '2026-11-30'")).rows);
  assert.equal(rows.reduce((sum,row)=>sum+BigInt(row.provolone_count),0n).toString(),totals.provolone.count);
  assert.equal(rows.reduce((sum,row)=>sum+BigInt(row.parmesan_count),0n).toString(),totals.parmesan.count);
  const monthly=(await db.query("select commercial_dashboard_monthly('2026-11-01','2026-11-30') r")).rows[0].r;
  assert.equal(monthly[0].provolone_count,'7');
  await save('2026-12-31',1);await save('2027-01-03',2);await save('2027-01-04',3);
  const year=(await db.query("select commercial_dashboard_weekly_dispatches('2026-12-28','2027-01-10') r")).rows[0].r;
  assert.deepEqual(year.map(row=>row.provolone_count),['3','3']);
  await assert.rejects(()=>db.query("select commercial_dashboard_weekly_dispatches('2026-12-01','2026-11-01')"),e=>e.code==='22023');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(()=>db.query("select commercial_dashboard_weekly_dispatches('2026-11-01','2026-11-30')"),e=>e.code==='42501');}
 }finally{await db.close();}
});
