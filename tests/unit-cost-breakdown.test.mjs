import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';

test('desglose por kg conserva costos mensuales, reparto de leche, exclusiones y permisos',async()=>{
 const db=await database({through:'202612110005_cheese_unit_costs.sql'});
 const report=async month=>(await db.query('select commercial_dashboard_unit_costs($1) result',[month])).rows[0].result;
 try{
  await db.exec(await readFile(new URL('../supabase/migrations/202612170001_unit_cost_breakdown.sql',import.meta.url),'utf8'));
  await actor(db,'admin');
  let result=await report('2020-01-01');
  assert.equal(result.average_cost,null);assert.ok(result.components.every(row=>row.average_cost===null));
  await db.query('select save_production_batch(null,null,$1)',[{elaboration_date:'2020-01-02',milk_liters:'1000',provolone_count:22,parmesan_count:2}]);
  result=await report('2020-01-01');assert.equal(result.average_cost,null);assert.ok(result.components.every(row=>row.average_cost===null));
  await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true)',[randomUUID(),{dispatch_date:'2020-01-03',destination:'consumption',customer_id:null,provolone_count:1,provolone_kg:'3.585',parmesan_count:1,parmesan_kg:'6.399',portion_count:0,portion_kg:null}]);
  const monthly=(await db.query("select get_monthly_costs('2020-01-01') result")).rows[0].result;
  result=await report('2020-01-01');
  assert.equal(result.month,'2020-01');
  assert.ok(!result.components.some(row=>row.key==='purchases'));
  for(const cheese of ['provolone','parmesan','average']){
   const sum=result.components.reduce((value,row)=>value+Number(row[`${cheese}_cost`]),0);
   assert.ok(Math.abs(sum-Number(result[`${cheese}_cost`]))<.006);
  }
  const milk=result.components.find(row=>row.key==='milk');
  assert.ok(Number(milk.parmesan_cost)>Number(milk.provolone_cost));
  const labor=result.components.find(row=>row.key==='labor');
  const laborMonthly=monthly.rows.filter(row=>['assistant','cheesemaker'].includes(row.key)).reduce((sum,row)=>sum+Number(row.amount),0);
  assert.equal(Number(labor.monthly_amount),laborMonthly);
  assert.ok(Math.abs(Number(labor.average_cost)-laborMonthly/Number(result.estimated_production_kg))<.000001);
  const other=result.components.filter(row=>row.key!=='milk');
  assert.ok(other.every(row=>row.provolone_cost===row.parmesan_cost&&row.parmesan_cost===row.average_cost));
  await db.exec('reset role');
  await db.query("insert into monthly_cost_entries(month,concept_key,override_amount,updated_by) values('2020-01-01','purchases',50000,auth.uid())");
  await actor(db,'admin');
  const after=await report('2020-01-01');
  assert.deepEqual(after.components,result.components);assert.equal(after.average_cost,result.average_cost);
  const feb=await report('2020-02-01');assert.equal(feb.average_cost,null);assert.ok(feb.components.every(row=>row.average_cost===null));
  await assert.rejects(()=>report('2020-01-02'),e=>e.code==='22023');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(()=>report('2020-01-01'),e=>e.code==='42501');}
 }finally{await db.close();}
});
