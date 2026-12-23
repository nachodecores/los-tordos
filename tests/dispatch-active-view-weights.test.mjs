import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';

test('cuenta multirrol: subraya solo la ultima enmienda hecha desde vista Logistica',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 const apply=async file=>db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
 try{
  await apply('202612210001_dispatch_weight_changes.sql');await apply('202612210002_logistics_weight_changes.sql');
  await db.query("update staff_profiles set roles=array['admin','logistica','produccion'] where id=$1",[ids.admin]);
  await actor(db,'admin');
  const data={dispatch_date:'2026-12-23',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:'7',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
  const key=randomUUID();const id=(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,null) as id',[key,data])).rows[0].id;
  await db.query('select save_dairy_dispatch_with_delivery($1,1,$2,$3,null)',[id,key,{...data,provolone_kg:'8'}]);
  const changes=async()=>(await db.query('select dispatch_weight_changes($1) as result',[[id]])).rows[0].result;
  assert.equal((await changes()).length,1);
  await db.exec('reset role');await apply('202612230006_dispatch_active_view_weights.sql');await actor(db,'admin');
  assert.equal((await changes()).length,0);
  for(const [index,view] of ['admin','logistica','admin','produccion'].entries()){
   const version=(await db.query('select version from dairy_dispatches where id=$1',[id])).rows[0].version;
   await db.query('select save_dairy_dispatch_in_view($1,$2,$3,$4,null,$5)',[id,version,key,{...data,provolone_kg:String(9+index)},view]);
   assert.equal((await changes()).length,view==='logistica'?1:0);
  }
  await db.exec('reset role');await db.query("update staff_profiles set roles=array['admin'] where id=$1",[ids.admin]);await actor(db,'admin');
  const version=(await db.query('select version from dairy_dispatches where id=$1',[id])).rows[0].version;
  await assert.rejects(db.query('select save_dairy_dispatch_in_view($1,$2,$3,$4,null,$5)',[id,version,key,data,'logistica']),e=>e.code==='42501');
 }finally{await db.close();}
});
