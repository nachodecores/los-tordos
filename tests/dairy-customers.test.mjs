import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { database, actor, ids } from "./helpers/database.mjs";
import { dairyCustomerData } from "../src/lib/production/customer-validation.mjs";
import { getPanelContent } from "../src/lib/admin/panel.mjs";

let db;
const sample={name:"Cliente de quesería",active:true,provolone_price_per_kg:"395.25",parmesan_price_per_kg:null,portion_price_per_package:"100.10"};
before(async()=>{ db=await database(); });
after(async()=>{ await db?.close(); });
beforeEach(async()=>{ await db.exec("begin"); await actor(db,"admin"); });
afterEach(async()=>{ await db.exec("rollback"); });
async function save(data=sample,id=null,version=null){return (await db.query("select public.save_dairy_customer($1,$2,$3) as id",[id,version,data])).rows[0].id;}
async function rejects(operation,code){await db.exec("savepoint expected_error");await assert.rejects(operation,error=>error.code===code);await db.exec("rollback to savepoint expected_error");}

test("alta sin telefono ni direccion, precios opcionales exactos y separada de venta directa",async()=>{
 const id=await save(); const {rows}=await db.query("select * from dairy_customer_profiles where id=$1",[id]);
 assert.equal(rows[0].provolone_price_per_kg,"395.25");assert.equal(rows[0].parmesan_price_per_kg,null);assert.equal(rows[0].portion_price_per_package,"100.10");
 assert.equal((await db.query("select count(*)::int as n from commercial_customers")).rows[0].n,0);
 const blank=await save({...sample,name:"Sin precios",provolone_price_per_kg:null,portion_price_per_package:null});assert.ok(blank);
 await db.exec("reset role");
 assert.equal((await db.query("select count(*)::int as n from commercial_orders")).rows[0].n,0);
});
test("edicion atomica de perfil y precios, desactivacion y auditoria",async()=>{
 const id=await save();await save({...sample,active:false,name:"Nombre corregido",provolone_price_per_kg:"410.50"},id,1);
 const {rows}=await db.query("select * from dairy_customer_profiles where id=$1",[id]);assert.equal(rows[0].version,2);assert.equal(rows[0].active,false);assert.equal(rows[0].provolone_price_per_kg,"410.50");
 const audit=(await db.query("select actor_id,details from access_audit where action='dairy_customer.updated'")).rows[0];assert.equal(audit.actor_id,ids.admin);assert.equal(audit.details.before_prices.provolone_price_per_kg,395.25);assert.equal(audit.details.after.name,"Nombre corregido");
 await rejects(()=>save({...sample,provolone_price_per_kg:"999"},id,1),"40001");
 assert.equal((await db.query("select provolone_price_per_kg from dairy_customer_profiles where id=$1",[id])).rows[0].provolone_price_per_kg,"410.50");
});
test("SQL rechaza campos extra, nombres vacios y precios negativos o redondeados",async()=>{
 for(const data of [{...sample,name:" "},{...sample,phone:"123"},{...sample,active:"true"},{...sample,provolone_price_per_kg:"1.234"},{...sample,parmesan_price_per_kg:"-1"},{...sample,portion_price_per_package:"0"}])await rejects(()=>save(data),"22023");
 assert.equal((await db.query("select count(*)::int as n from dairy_customers")).rows[0].n,0);
});
test("reparto y cobranzas no ven precios en tablas, vista ni auditoria y no escriben",async()=>{
 await save();
 for(const role of ["reparto","cobranzas"]){await actor(db,role);for(const table of ["dairy_customers","dairy_customer_prices","dairy_customer_profiles","access_audit"])assert.equal((await db.query(`select * from ${table}`)).rows.length,0);await rejects(()=>save(),"42501");}
 await db.exec("reset role; set role anon");await rejects(()=>db.query("select * from public.dairy_customer_profiles"),"42501");await rejects(()=>save(),"42501");
});
test("ni admin escribe directamente precios o borra clientes",async()=>{
 const id=await save();await rejects(()=>db.query("update dairy_customer_prices set provolone_price_per_kg=1 where customer_id=$1",[id]),"42501");await rejects(()=>db.query("delete from dairy_customers where id=$1",[id]),"42501");
});
test("permisos se revocan por desactivacion, onboarding o sesion eliminada",async()=>{
 for(const mutation of ["update staff_profiles set active=false where id=$1","update staff_profiles set onboarding_required=true where id=$1","delete from auth.sessions where user_id=$1"]){
  await db.exec("savepoint revoke_access; reset role");await db.query(mutation,[ids.admin]);await actor(db,"admin");await rejects(()=>save(),"42501");await db.exec("rollback to savepoint revoke_access");
 }
});
test("formulario normaliza coma decimal y mantiene precios opcionales",()=>{
 const data=dairyCustomerData(new Map([["name"," Cliente "],["provolone_price_per_kg","395,25"]]));assert.equal(data.name,"Cliente");assert.equal(data.provolone_price_per_kg,"395.25");assert.equal(data.parmesan_price_per_kg,null);assert.equal(Object.hasOwn(data,'active'),false);
 for(const value of ["0","-3","1.234","NaN"])assert.throws(()=>dairyCustomerData(new Map([["name","Cliente"],["provolone_price_per_kg",value]])));
 assert.ok(getPanelContent(["admin"]).navigation.some(item=>item.href==="/admin/dairy-customers"));
 for(const role of ["reparto","cobranzas"])assert.equal(getPanelContent([role]).navigation.some(item=>item.href==="/admin/dairy-customers"),false);
});
