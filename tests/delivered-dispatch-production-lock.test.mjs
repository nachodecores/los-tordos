import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {saveError} from '../src/lib/commercial/errors.mjs';

test('Produccion edita pendientes pero no entregados, incluso por RPC antigua o cuenta multirrol',async()=>{
 const db=await database({through:'202612300002_lock_delivered_dispatch_production.sql'});
 try{
  await db.query("update staff_profiles set roles=array['admin','logistica','produccion'] where id=$1",[ids.admin]);
  await db.query("update staff_profiles set roles=array['produccion'] where id=$1",[ids.reparto]);
  await actor(db,'admin');
  const key=randomUUID(),data={dispatch_date:'2026-12-23',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:'7',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
  const id=(await db.query('select save_dairy_dispatch_in_view(null,null,$1,$2,null,\'admin\') id',[key,data])).rows[0].id;
  const row=async()=>(await db.query('select * from dairy_dispatches where id=$1',[id])).rows[0];
  const save=async(view,kg)=>db.query('select save_dairy_dispatch_in_view($1,$2,$3,$4,null,$5)',[id,(await row()).version,key,{...data,provolone_kg:kg},view]);
  await actor(db,'reparto');await save('produccion','8');
  await actor(db,'admin');await db.query('select set_dairy_dispatch_delivery($1,$2,true)',[id,(await row()).version]);
  const delivered=await row();
  for(const user of ['reparto','admin']){
   await actor(db,user);
   await assert.rejects(()=>save('produccion','9'),e=>e.code==='42501'&&e.message==='Delivered dispatch is locked for production');
   assert.deepEqual(await row(),delivered);
  }
  await actor(db,'reparto');
  for(const sql of ['select save_dairy_dispatch($1,$2,$3,$4)','select save_dairy_dispatch_with_delivery($1,$2,$3,$4,null)']){
   await assert.rejects(()=>db.query(sql,[id,delivered.version,key,{...data,provolone_kg:'9'}]),e=>e.code==='42501');
  }
  await actor(db,'admin');await save('logistica','9');await save('admin','10');
  await db.query('select set_dairy_dispatch_delivery($1,$2,false)',[id,(await row()).version]);
  await actor(db,'reparto');await save('produccion','11');
  assert.equal(Number((await row()).provolone_kg),11);
  assert.match(saveError({code:'42501',message:'Delivered dispatch is locked for production'}),/ya marcó.*entregado/);
 }finally{await db.close();}
});
