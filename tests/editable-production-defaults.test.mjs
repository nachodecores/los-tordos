import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';
test('defaults editables, permisos, concurrencia y vigencia automatica sin cambiar registros',async()=>{
 const db=await database({through:'202612110004_editable_production_defaults.sql'});
 try{
  await actor(db,'admin');
  const get=async date=>(await db.query('select get_production_defaults($1) data',[date])).rows[0].data;
  assert.equal((await get('2026-12-10')).provolone_count,18);
  assert.equal((await get('2026-12-11')).provolone_count,22);
  const today=(await db.query("select (now() at time zone 'America/Montevideo')::date::text d")).rows[0].d;
  const initial=await get(today);
  const batch=(await db.query('select save_production_batch(null,null,$1) id',[{elaboration_date:today,milk_liters:'1000',provolone_count:22,parmesan_count:2}])).rows[0].id;
  const next=(await db.query('select save_production_defaults(20,3,$1,$2) data',[initial.effective_date,initial.version])).rows[0].data;
  assert.equal(next.provolone_count,20);assert.equal(next.parmesan_count,3);
  assert.equal((await db.query('select provolone_count from production_batches where id=$1',[batch])).rows[0].provolone_count,22);
  await assert.rejects(()=>db.query('select save_production_defaults(21,2,$1,$2)',[initial.effective_date,initial.version]),error=>error.code==='40001');
  await assert.rejects(()=>db.query('select save_production_defaults(0,0,$1,$2)',[next.effective_date,next.version]),error=>error.code==='22023');
  await db.exec('reset role');await db.query("update staff_profiles set roles=array['produccion'] where id=$1",[ids.reparto]);await actor(db,'reparto');
  assert.equal((await get(today)).provolone_count,20);
  await assert.rejects(()=>db.query('select save_production_defaults(19,4,$1,$2)',[next.effective_date,next.version]),error=>error.code==='42501');
  await assert.rejects(()=>db.query('select * from production_defaults'),error=>error.code==='42501');
  await db.exec("reset role;insert into production_defaults(effective_date,provolone_count,parmesan_count) values('2099-01-01',24,1);update private.standard_production_schedule set enabled=true,starts_on='2099-01-01',processed_until='2098-12-31'");
  await db.query("select private.fill_standard_production('2099-01-08')");
  const automatic=(await db.query("select provolone_count,parmesan_count from production_batches where elaboration_date>='2099-01-01'")).rows;
  assert.ok(automatic.length>0);assert.ok(automatic.every(row=>row.provolone_count===24&&row.parmesan_count===1));
  assert.equal((await db.query("select count(*)::int n from access_audit where action='production.defaults_updated'")).rows[0].n,1);
 }finally{await db.close();}
});
