import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
import {standardProduction,nextProductionDate} from '../src/lib/production/defaults.mjs';
import {productionData} from '../src/lib/production/validation.mjs';
test('valores estandar y fecha siguiente sin alterar una elaboracion existente',()=>{
 assert.deepEqual(standardProduction('2026-12-04'),{elaboration_date:'2026-12-04',milk_liters:'1000',provolone_count:'18',parmesan_count:'4',comment:''});
 assert.equal(nextProductionDate('2026-12-31'),'2027-01-01');
 assert.equal(nextProductionDate('2024-02-28'),'2024-02-29');
 assert.equal(nextProductionDate('2026-02-28'),'2026-03-01');
 assert.equal(nextProductionDate(null,new Date('2026-12-04T01:00:00Z')),'2026-12-03');
 const form=new Map(Object.entries({...standardProduction('2026-12-04'),comment:'  Observación\nsegunda línea  '}));
 assert.equal(productionData(form).comment,'Observación\nsegunda línea');
 form.set('comment','a'.repeat(1001));assert.throws(()=>productionData(form));
});
test('comentario opcional conserva elaboraciones, versiones, bajas y auditoria',async()=>{
 const db=await database({through:'202612020013_remove_wholesale_customer_status.sql'});
 try{
  await actor(db,'admin');
  const data={elaboration_date:'2026-12-03',milk_liters:'1000',provolone_count:18,parmesan_count:4};
  const id=(await db.query('select save_production_batch(null,null,$1) id',[data])).rows[0].id;
  await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/202612030001_production_comment.sql',import.meta.url),'utf8'));
  await actor(db,'admin');
  assert.equal((await db.query('select comment from production_batches where id=$1',[id])).rows[0].comment,null);
  await db.query('select save_production_batch($1,1,$2)',[id,{...data,comment:'Leche fría\nRevisar hormas'}]);
  await db.query('select save_production_batch($1,2,$2)',[id,data]);
  assert.equal((await db.query('select comment from production_batches where id=$1',[id])).rows[0].comment,'Leche fría\nRevisar hormas');
  await assert.rejects(()=>db.query('select save_production_batch($1,2,$2)',[id,{...data,comment:'Viejo'}]),e=>e.code==='40001');
  for(const comment of [123,{},'a'.repeat(1001)])await assert.rejects(()=>db.query('select save_production_batch(null,null,$1)',[{...data,comment}]),e=>e.code==='22023');
  await db.query('select save_production_batch($1,3,$2)',[id,{...data,comment:''}]);
  assert.equal((await db.query('select comment from production_batches where id=$1',[id])).rows[0].comment,null);
  const audit=(await db.query("select before_data,after_data from production_batch_events where batch_id=$1 and event_type='updated' order by id limit 1",[id])).rows[0];
  assert.equal(audit.before_data.comment,null);assert.equal(audit.after_data.comment,'Leche fría\nRevisar hormas');
  await db.query('select delete_production_batch($1,4)',[id]);
  await assert.rejects(()=>db.query('select save_production_batch($1,5,$2)',[id,data]),e=>e.code==='P0002');
  await actor(db,'reparto');await assert.rejects(()=>db.query('select save_production_batch(null,null,$1)',[data]),e=>e.code==='42501');
 }finally{await db.close();}
});
