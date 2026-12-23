import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';

test('cobros: solo entregados, control de version, auditoria y sin movimientos de stock',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  for(const file of ['202612230001_collections_dispatch_read.sql','202612230003_dispatch_collections.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  await actor(db,'admin');
  const data={dispatch_date:'2026-12-23',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:'7',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
  const id=(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,null) as id',[randomUUID(),data])).rows[0].id;
  await actor(db,'cobranzas');
  await assert.rejects(db.query('select set_dairy_dispatch_collection($1,1,true)',[id]),e=>e.code==='23514');
  await actor(db,'admin');await db.query('select set_dairy_dispatch_delivery($1,1,true)',[id]);
  await db.exec('reset role');const ledger=(await db.query('select * from dairy_stock_movements order by id')).rows;
  await actor(db,'reparto');
  await assert.rejects(db.query('select set_dairy_dispatch_collection($1,2,true)',[id]),e=>e.code==='42501');
  await actor(db,'cobranzas');
  await db.query('select set_dairy_dispatch_collection($1,2,true)',[id]);
  let row=(await db.query('select * from dairy_dispatches where id=$1',[id])).rows[0];
  assert.equal(row.collected,true);assert.equal(row.collection_updated_by,ids.cobranzas);assert.ok(row.collection_updated_at);assert.equal(row.version,3);
  await assert.rejects(db.query('select set_dairy_dispatch_collection($1,2,false)',[id]),e=>e.code==='40001');
  await actor(db,'admin');
  await assert.rejects(db.query('select set_dairy_dispatch_delivery($1,3,false)',[id]),e=>e.code==='23514');
  await actor(db,'cobranzas');await db.query('select set_dairy_dispatch_collection($1,3,false)',[id]);
  row=(await db.query('select * from dairy_dispatches where id=$1',[id])).rows[0];assert.equal(row.collected,false);assert.equal(row.version,4);
  await db.exec('reset role');assert.deepEqual((await db.query('select * from dairy_stock_movements order by id')).rows,ledger);
  assert.equal((await db.query("select count(*)::int as n from access_audit where action in ('dispatch.collected','dispatch.collection_reverted')")).rows[0].n,2);
 }finally{await db.close();}
});
