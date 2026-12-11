import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from './helpers/database.mjs';
test('nuevo estandar automatico desde 11/12 sin alterar dias anteriores ni duplicar',async()=>{
 const db=await database({through:'202612110003_standard_production_22_2.sql'});
 try{
  await db.exec("update private.standard_production_schedule set enabled=true,starts_on='2026-12-10',processed_until='2026-12-09'");
  await db.query("select private.fill_standard_production('2026-12-12')");
  const rows=(await db.query('select provolone_count,parmesan_count from production_batches order by elaboration_date')).rows;
  assert.deepEqual(rows,[{provolone_count:18,parmesan_count:4},{provolone_count:22,parmesan_count:2}]);
  assert.equal((await db.query("select private.fill_standard_production('2026-12-12') n")).rows[0].n,0);
 }finally{await db.close();}
});
