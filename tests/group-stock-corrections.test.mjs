import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {stockCorrectionNote} from '../src/lib/production/stock-corrections.mjs';
test('historial agrupa correcciones antes de paginar sin cambiar saldos ni libro',async()=>{
 const db=await database({through:'202612110001_restore_delete_dispatch_row.sql'});
 try{
  await actor(db,'admin');
  await db.query("select initialize_dairy_stock('2020-12-01',100,50,$1)",[randomUUID()]);
  const payload={elaboration_date:'2020-12-02',milk_liters:'1000',provolone_count:18,parmesan_count:4};
  const id=(await db.query('select save_production_batch(null,null,$1) id',[payload])).rows[0].id;
  await db.query('select save_production_batch($1,1,$2)',[id,{...payload,provolone_count:16}]);
  await db.query('select save_production_batch($1,2,$2)',[id,{...payload,provolone_count:17,parmesan_count:5}]);
  const dispatch={dispatch_date:'2020-12-03',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:null,parmesan_count:1,parmesan_kg:null,portion_count:0,portion_kg:null};
  const out=(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true) id',[randomUUID(),dispatch])).rows[0].id;
  const version=(await db.query('select version from dairy_dispatches where id=$1',[out])).rows[0].version;
  await db.query('select save_dairy_dispatch_with_delivery($1,$2,$3,$4,null)',[out,version,randomUUID(),{...dispatch,provolone_count:3}]);
  const stock=async before=>(await db.query('select get_dairy_stock($1) data',[before??null])).rows[0].data;
  const before=await stock();await db.exec('reset role');
  const rawBefore=(await db.query('select * from dairy_stock_movements order by id')).rows;
  await db.exec(await readFile(new URL('../supabase/migrations/202612110002_group_stock_corrections.sql',import.meta.url),'utf8'));
  assert.deepEqual((await db.query('select * from dairy_stock_movements order by id')).rows,rawBefore);
  await actor(db,'admin');const after=await stock();
  assert.equal(after.provolone,before.provolone);assert.equal(after.parmesan,before.parmesan);
  const rows=after.movements.filter(row=>row.source_type==='production');
  assert.equal(rows.length,1);assert.equal(rows[0].provolone_delta,'17');assert.equal(rows[0].parmesan_delta,'5');assert.equal(rows[0].corrections.length,2);
  const note=stockCorrectionNote(rows[0].corrections);
  assert.match(note,/Editado por admin/);assert.match(note,/18 → 16 \(-2\)/);assert.match(note,/16 → 17 \(\+1\)/);
  const delivery=after.movements.find(row=>row.source_type==='dispatch');
  assert.equal(delivery.provolone_delta,'-3');assert.match(stockCorrectionNote(delivery.corrections),/2 → 3 \(\+1\)/);
  // El mismo registro aparece una sola vez aunque sus reversiones superen una pagina.
  for(let i=0;i<51;i++)await db.query("select add_dairy_stock_adjustment('2020-12-04',1,0,'Prueba paginacion',$1)",[randomUUID()]);
  const first=await stock(),second=await stock(first.movements.at(-1).id);
  assert.equal(first.movements.length,50);assert.equal(second.movements.filter(row=>row.source_id===id).length,1);
  await db.query('select delete_production_batch($1,3)',[id]);
  const deleted=(await stock()).movements.find(row=>row.source_id===id);
  assert.equal(deleted.provolone_delta,'0');assert.match(stockCorrectionNote(deleted.corrections),/17 → 0 \(-17\)/);
 }finally{await db.close();}
});
