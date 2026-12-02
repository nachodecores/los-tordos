import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { database, actor, ids } from "./helpers/database.mjs";
import { productionData } from "../src/lib/production/validation.mjs";
import { getPanelContent } from "../src/lib/admin/panel.mjs";

let db;
const sample = { elaboration_date: "2026-11-26", milk_liters: "1200.125", provolone_count: 80, parmesan_count: 12 };
before(async () => { db = await database(); });
after(async () => { await db?.close(); });
beforeEach(async () => { await db.exec("begin"); await actor(db,"admin"); });
afterEach(async () => { await db.exec("rollback"); });
async function save(data=sample,id=null,version=null) {
 return (await db.query("select public.save_production_batch($1,$2,$3) as id",[id,version,data])).rows[0].id;
}
async function rejects(operation,code) {
 await db.exec("savepoint expected_error");
 await assert.rejects(operation,error=>error.code===code);
 await db.exec("rollback to savepoint expected_error");
}
test("crea dos elaboraciones en la misma fecha, conserva litros y registra responsable",async()=>{
 const first=await save(); const second=await save(); assert.notEqual(first,second);
 const {rows}=await db.query("select milk_liters::text,created_by from production_batches where id=$1",[first]);
 assert.equal(rows[0].milk_liters,"1200.125"); assert.equal(rows[0].created_by,ids.admin);
 assert.equal((await db.query("select count(*)::int as n from production_batch_events")).rows[0].n,2);
 assert.equal((await db.query("select count(*)::int as n from commercial_stock_accounts")).rows[0].n,0);
});
test("correccion auditada y version vieja rechazada sin sobrescribir",async()=>{
 const id=await save(); await save({...sample,provolone_count:85},id,1);
 await rejects(()=>save({...sample,provolone_count:90},id,1),"40001");
 const {rows}=await db.query("select before_data,after_data from production_batch_events where batch_id=$1 order by id desc",[id]);
 assert.equal(rows.length,2); assert.equal(rows[0].before_data.provolone_count,80); assert.equal(rows[0].after_data.provolone_count,85);
});
test("valida cantidades, fecha, campos permitidos y precision de litros en SQL",async()=>{
 for(const data of [{...sample,provolone_count:-1},{...sample,milk_liters:"12.1234"},{...sample,elaboration_date:"2026-02-30"},{...sample,roles:["admin"]},{...sample,milk_liters:null}]) await rejects(()=>save(data),"22023");
 await rejects(()=>save({...sample,provolone_count:0,parmesan_count:0}),"23514");
 await rejects(()=>save({...sample,milk_liters:"0"}),"23514");
});
test("reparto y cobranzas no leen ni modifican elaboraciones",async()=>{
 await save();
 for(const role of ["reparto","cobranzas"]){ await actor(db,role); assert.equal((await db.query("select * from production_batches")).rows.length,0); assert.equal((await db.query("select * from production_batch_events")).rows.length,0); await rejects(()=>save(),"42501"); }
});
test("no permite escrituras directas ni alterar historial aun siendo admin",async()=>{
 const id=await save();
 await rejects(()=>db.query("update production_batches set provolone_count=1 where id=$1",[id]),"42501");
 await rejects(()=>db.query("delete from production_batch_events where batch_id=$1",[id]),"42501");
 await db.exec("reset role; set role anon"); await rejects(()=>save(),"42501");
});
test("administrador desactivado no opera",async()=>{
 await db.exec("reset role"); await db.query("update staff_profiles set active=false where id=$1",[ids.admin]); await actor(db,"admin");
 await rejects(()=>save(),"42501");
});
test("formulario acepta coma decimal y rechaza fechas o cantidades invalidas",()=>{
 const form=data=>new Map(Object.entries(data));
 assert.equal(productionData(form({...sample,milk_liters:"1200,125"})).milk_liters,"1200.125");
 for(const values of [{...sample,elaboration_date:"2026-02-30"},{...sample,provolone_count:"1.5"},{...sample,milk_liters:"NaN"},{...sample,provolone_count:0,parmesan_count:0}]) assert.throws(()=>productionData(form(values)));
 assert.ok(getPanelContent(["admin"]).navigation.some(item=>item.href==="/admin/production"));
 for(const role of ["reparto","cobranzas"]) assert.equal(getPanelContent([role]).navigation.some(item=>item.href==="/admin/production"),false);
});

test("elimina elaboracion conservando auditoria y bloqueando edicion posterior",async()=>{
 const id=await save();
 await db.query("select public.delete_production_batch($1,1)",[id]);
 const row=(await db.query("select deleted_at,deleted_by,version from production_batches where id=$1",[id])).rows[0];
 assert.ok(row.deleted_at);assert.equal(row.deleted_by,ids.admin);assert.equal(row.version,2);
 const events=(await db.query("select event_type from production_batch_events where batch_id=$1 order by id",[id])).rows;
 assert.deepEqual(events.map(event=>event.event_type),['created','deleted']);
 await rejects(()=>save(sample,id,2),'P0002');
 assert.equal((await db.query("select count(*)::int n from commercial_stock_accounts")).rows[0].n,0);
});
test("eliminacion valida version y permisos sin borrar parcialmente",async()=>{
 const id=await save();await save({...sample,provolone_count:90},id,1);
 await rejects(()=>db.query("select public.delete_production_batch($1,1)",[id]),'40001');
 for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>db.query("select public.delete_production_batch($1,2)",[id]),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>db.query("select public.delete_production_batch($1,2)",[id]),'42501');
 await actor(db,'admin');assert.equal((await db.query("select deleted_at from production_batches where id=$1",[id])).rows[0].deleted_at,null);
});
