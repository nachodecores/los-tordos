import test,{before,after,beforeEach,afterEach} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {database,actor,ids} from "./helpers/database.mjs";
let db;
const data={dispatch_date:"2026-11-27",destination:"consumption",customer_id:null,provolone_count:1,provolone_kg:"4",parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
before(async()=>{db=await database();});after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec("begin");await actor(db,"admin");});afterEach(async()=>{await db.exec("rollback");});
async function save(changes={},id=null,version=null,key=randomUUID()){return (await db.query("select public.save_dairy_dispatch($1,$2,$3,$4) id",[id,version,key,{...data,...changes}])).rows[0].id;}
async function snapshot(){return (await db.query("select id,version from dairy_dispatches where dispatch_date='2026-11-27' and deleted_at is null order by id")).rows;}
async function remove(expected){return (await db.query("select public.delete_dairy_dispatch('2026-11-27',$1) n",[JSON.stringify(expected)])).rows[0].n;}
async function rejects(fn,code){await db.exec("savepoint expected_error");await assert.rejects(fn,error=>error.code===code);await db.exec("rollback to savepoint expected_error");}
test("elimina la tabla completa conservando registros, valoraciones y auditoria",async()=>{
 await save();await save();const other=await save({dispatch_date:"2026-11-20"});const expected=await snapshot();assert.equal(await remove(expected),2);
 const rows=(await db.query("select deleted_at,deleted_by,version from dairy_dispatches where dispatch_date='2026-11-27'")).rows;
 assert.ok(rows.every(row=>row.deleted_at&&row.deleted_by===ids.admin&&row.version===2));
 assert.equal((await db.query("select deleted_at from dairy_dispatches where id=$1",[other])).rows[0].deleted_at,null);
 assert.equal((await db.query("select count(*)::int n from dairy_dispatch_valuations")).rows[0].n,3);
 assert.equal((await db.query("select count(*)::int n from dairy_dispatch_events")).rows[0].n,5);
 assert.equal((await db.query("select details from access_audit where action='dairy_dispatch.deleted'")).rows[0].details.count,2);
});
test("version cambiada o fila agregada impide eliminar sin bajas parciales",async()=>{
 const id=await save();const expected=await snapshot();await save({provolone_count:2},id,1);await rejects(()=>remove(expected),"40001");
 const next=await snapshot();await save();await rejects(()=>remove(next),"40001");assert.equal((await snapshot()).length,2);
});
test("no se editan ni se reactivan registros eliminados, pero se puede recrear la fecha",async()=>{
 const key=randomUUID();const id=await save({},null,null,key);await remove(await snapshot());
 await rejects(()=>save({},id,2),"P0002");await rejects(()=>save({},null,null,key),"P0002");
 await save();assert.equal((await snapshot()).length,1);
});
test("reparto, cobranzas y anonimo no eliminan, tampoco un administrador desactivado",async()=>{
 await save();const expected=await snapshot();
 for(const role of ["reparto","cobranzas"]){await actor(db,role);await rejects(()=>remove(expected),"42501");}
 await db.exec("reset role;set role anon");await rejects(()=>remove(expected),"42501");
 await db.exec("reset role");await db.query("update staff_profiles set active=false where id=$1",[ids.admin]);await actor(db,"admin");await rejects(()=>remove(expected),"42501");
});

test("elimina solo la fila elegida y conserva las otras del despacho",async()=>{
 const first=await save();const second=await save();
 await db.query("select public.delete_dairy_dispatch_row($1,1)",[first]);
 const active=await snapshot();assert.equal(active.length,1);assert.equal(active[0].id,second);
 const row=(await db.query("select deleted_at,deleted_by from dairy_dispatches where id=$1",[first])).rows[0];assert.ok(row.deleted_at);assert.equal(row.deleted_by,ids.admin);
 assert.equal((await db.query("select count(*)::int n from dairy_dispatch_valuations")).rows[0].n,2);
 await rejects(()=>db.query("select public.delete_dairy_dispatch_row($1,2)",[first]),'P0002');
 assert.equal(await remove(active),1);
});
test("eliminar fila exige permisos y version actual",async()=>{
 const id=await save();await save({provolone_count:2},id,1);
 await rejects(()=>db.query("select public.delete_dairy_dispatch_row($1,1)",[id]),'40001');
 for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>db.query("select public.delete_dairy_dispatch_row($1,2)",[id]),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>db.query("select public.delete_dairy_dispatch_row($1,2)",[id]),'42501');
});
