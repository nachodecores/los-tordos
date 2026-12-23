import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';

test('Admin puede desconfirmar y reconfirmar sin duplicar stock, con version y auditoria',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  for(const file of ['202612230001_collections_dispatch_read.sql','202612230002_dispatch_order_preparation.sql','202612230003_dispatch_collections.sql','202612230004_unconfirm_dispatch_orders.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  await actor(db,'admin');
  await db.query('select save_dairy_customer(null,null,$1)',[{name:'Cliente prueba',provolone_price_per_kg:'400',parmesan_price_per_kg:'420',portion_price_per_package:null}]);
  await db.query("select create_dispatch_order_list('2026-12-24')");
  const page=async()=>(await db.query("select dispatch_order_preparation_page('2026-12-24') as p")).rows[0].p;
  let prep=(await page()).rows[0];
  const quantities={provolone_count:4,provolone_kg:'14',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
  await db.query('select save_dispatch_order_preparation($1,$2,$3)',[prep.id,prep.version,quantities]);
  prep=(await page()).rows[0];
  let id=(await db.query('select confirm_dispatch_order_preparation($1,$2) as id',[prep.id,prep.version])).rows[0].id;
  for(let cycle=0;cycle<2;cycle++){
   const record=(await db.query('select * from dairy_dispatches where id=$1',[id])).rows[0];
   await actor(db,'cobranzas');await assert.rejects(db.query('select unconfirm_dispatch_order($1,$2)',[id,record.version]),e=>e.code==='42501');
   await actor(db,'admin');
   await assert.rejects(db.query('select unconfirm_dispatch_order($1,$2)',[id,record.version+1]),e=>e.code==='40001');
   const previousId=id;
   await db.query('select unconfirm_dispatch_order($1,$2)',[id,record.version]);
   prep=(await page()).rows[0];assert.equal(prep.provolone_count,4);assert.equal(Number(prep.provolone_kg),14);
   assert.equal((await db.query('select * from dairy_dispatches where deleted_at is null')).rows.length,0);
   await db.exec('reset role');assert.equal(Number((await db.query('select sum(provolone_delta) as n from dairy_stock_movements')).rows[0].n),0);
   await actor(db,'admin');
   id=(await db.query('select confirm_dispatch_order_preparation($1,$2) as id',[prep.id,prep.version])).rows[0].id;
   assert.notEqual(id,previousId);assert.equal((await page()).rows.length,0);
   await db.exec('reset role');assert.equal(Number((await db.query('select sum(provolone_delta) as n from dairy_stock_movements')).rows[0].n),-4);
   await actor(db,'admin');
  }
  const row=(await db.query('select * from dairy_dispatches where id=$1',[id])).rows[0];
  await db.query('select set_dairy_dispatch_delivery($1,$2,true)',[id,row.version]);
  await assert.rejects(db.query('select unconfirm_dispatch_order($1,$2)',[id,row.version+1]),e=>e.message==='Delivered or collected order');
 }finally{await db.close();}
});
