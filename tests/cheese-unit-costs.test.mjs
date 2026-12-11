import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';

test('costos por queso conservan leche real, excluyen compras y usan produccion en vez de ventas',async()=>{
 const db=await database({through:'202612110005_cheese_unit_costs.sql'});
 try{
  await actor(db,'admin');
  const report=async month=>(await db.query('select commercial_dashboard_unit_costs($1) r',[month])).rows[0].r;
  assert.equal((await report('2020-01-01')).average_cost,null);
  await db.query('select save_production_batch(null,null,$1)',[{elaboration_date:'2020-01-02',milk_liters:'1000',provolone_count:22,parmesan_count:2}]);
  assert.equal((await report('2020-01-01')).average_cost,null);
  assert.equal((await report('2020-01-01')).partial,true);
  await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true)',[randomUUID(),{dispatch_date:'2020-01-03',destination:'consumption',customer_id:null,provolone_count:1,provolone_kg:'3.585',parmesan_count:1,parmesan_kg:'6.399',portion_count:0,portion_kg:null}]);
  const monthly=async()=>(await db.query("select get_monthly_costs('2020-01-01') r")).rows[0].r;
  const costs=await monthly(),rows=costs.rows;
  const milk=Number(rows.find(r=>r.key==='milk').amount),total=Number(costs.total);
  const p=22*3.585,q=2*6.399,kg=p+q,equivalent=p*10.73+q*12.02;
  const result=await report('2020-01-01');
  assert.equal(result.estimated_production_kg,'91.668');
  assert.ok(Math.abs(Number(result.provolone_cost)-(milk*10.73/equivalent+(total-milk)/kg))<.006);
  assert.ok(Math.abs(Number(result.parmesan_cost)-(milk*12.02/equivalent+(total-milk)/kg))<.006);
  assert.ok(Math.abs(Number(result.provolone_cost)*p+Number(result.parmesan_cost)*q-total)<kg*.006);
  assert.ok(Number(result.parmesan_cost)>Number(result.provolone_cost));
  assert.equal(result.provolone_liters_per_kg,'10.73');
  assert.equal(result.parmesan_liters_per_kg,'12.02');
  assert.deepEqual(await monthly(),costs);
  await db.exec('reset role');
  await db.query("insert into monthly_cost_entries(month,concept_key,override_amount,updated_by) values('2020-01-01','purchases',50000,auth.uid())");
  await actor(db,'admin');
  const after=await report('2020-01-01');
  assert.equal(after.excluded_purchases,'50000.00');
  assert.equal(after.average_cost,result.average_cost);
  await assert.rejects(()=>report('2020-01-02'),e=>e.code==='22023');
  for(const role of ['reparto','cobranzas']){await actor(db,role);await assert.rejects(()=>report('2020-01-01'),e=>e.code==='42501');}
 }finally{await db.close();}
});
