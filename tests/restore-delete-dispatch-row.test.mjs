import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
test('repone la RPC ausente sin borrar datos y conserva permisos, version, stock y auditoria',async()=>{
 const db=await database({through:'202612100001_production_role.sql'});
 try{
  await actor(db,'admin');
  await db.query("select initialize_dairy_stock('2020-12-01',100,50,$1)",[randomUUID()]);
  const payload={dispatch_date:'2020-12-02',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:null,parmesan_count:1,parmesan_kg:null,portion_count:0,portion_kg:null};
  const add=async()=>(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true) id',[randomUUID(),payload])).rows[0].id;
  const first=await add(),second=await add();
  const stock=async()=>(await db.query('select get_dairy_stock() data')).rows[0].data;
  assert.equal((await stock()).provolone,'96');
  await db.exec('reset role;drop function public.delete_dairy_dispatch_row(uuid,integer)');
  const sql=await readFile(new URL('../supabase/migrations/202612110001_restore_delete_dispatch_row.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);await actor(db,'admin');
  assert.equal((await db.query('select count(*)::int n from dairy_dispatches where deleted_at is null')).rows[0].n,2);
  await assert.rejects(()=>db.query('select delete_dairy_dispatch_row($1,99)',[first]),error=>error.code==='40001');
  await actor(db,'reparto');
  await assert.rejects(()=>db.query('select delete_dairy_dispatch_row($1,2)',[first]),error=>error.code==='42501');
  await actor(db,'admin');
  const version=(await db.query('select version from dairy_dispatches where id=$1',[first])).rows[0].version;
  await db.query('select delete_dairy_dispatch_row($1,$2)',[first,version]);
  assert.equal((await stock()).provolone,'98');
  assert.equal((await db.query('select deleted_at from dairy_dispatches where id=$1',[second])).rows[0].deleted_at,null);
  assert.ok((await db.query('select deleted_at from dairy_dispatches where id=$1',[first])).rows[0].deleted_at);
  const audit=(await db.query("select details from access_audit where action='dairy_dispatch.row_deleted'")).rows;
  assert.equal(audit.length,1);assert.equal(audit[0].details.dispatch_id,first);
 }finally{await db.close();}
});
