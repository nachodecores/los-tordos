import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {costMargin} from '../src/lib/admin/costs.mjs';
test('margen resta importes exactos, negativos y cifras mayores que Number seguro',()=>{
 assert.equal(costMargin('500000.00','378000.00'),'122000.00');
 assert.equal(costMargin('100.25','110.50'),'-10.25');
 assert.equal(costMargin('0.00','0.00'),'0.00');
 assert.equal(costMargin('1234567890123456.78','1234567890123456.77'),'0.01');
 assert.equal(costMargin(null,'10'),null);
 assert.equal(costMargin('10',undefined),null);
});
test('historico admite hormas y kg por semana y por mes sin inventar pesos desconocidos',async()=>{
 const db=await database({through:'202612080003_weekly_dispatch_weights.sql'});
 try{
  await actor(db,'admin');
  const add=async(date,provo,kg,parme=0,parmeKg=null)=>db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:date,destination:'consumption',customer_id:null,provolone_count:provo,provolone_kg:kg,parmesan_count:parme,parmesan_kg:parmeKg,portion_count:0,portion_kg:null}]);
  await add('2020-12-05',5,'17.500',2,'8.100');await add('2020-12-06',3,null);await add('2020-12-19',2,null);await add('2021-01-02',1,'3.000');
  const removed=(await add('2020-12-20',99,'300.000')).rows[0];await db.query('select delete_dairy_dispatch_row($1,1)',[removed.id]);
  const weekly=(await db.query('select commercial_dashboard_weekly_all_dispatches() data')).rows[0].data;
  assert.equal(weekly[0].provolone_count,'8');assert.equal(weekly[0].provolone_kg,'17.500');assert.equal(weekly[0].parmesan_kg,'8.100');assert.equal(weekly[0].total_kg,'25.600');assert.equal(weekly[0].pending_weights,'1');
  assert.equal(weekly[1].provolone_count,'0');assert.equal(weekly[1].total_kg,'0');
  assert.equal(weekly[2].provolone_kg,null);assert.equal(weekly[2].total_kg,null);
  assert.equal(weekly.at(-1).period_end,'2021-01-02');
  const monthly=(await db.query('select commercial_dashboard_monthly_all_dispatches() data')).rows[0].data;
  assert.equal(monthly[0].provolone_count,'10');assert.equal(monthly[0].total_kg,'25.600');assert.equal(monthly.at(-1).month,'2021-01-01');
  await actor(db,'reparto');await assert.rejects(()=>db.query('select commercial_dashboard_weekly_all_dispatches()'),error=>error.code==='42501');
 }finally{await db.close();}
});
