import test,{before,after,beforeEach,afterEach} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {database,actor,ids} from "./helpers/database.mjs";
import {dispatchData} from "../src/lib/production/dispatch-validation.mjs";
let db,customer;
const prices={name:"Cliente real",active:true,provolone_price_per_kg:"300",parmesan_price_per_kg:"400",portion_price_per_package:"100"};
const base={dispatch_date:"2026-11-05",destination:"customer",provolone_count:2,provolone_kg:"10.125",parmesan_count:1,parmesan_kg:"5",portion_count:3,portion_kg:"1.3"};
before(async()=>{db=await database();});after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec("begin");await actor(db,"admin");customer=(await db.query("select public.save_dairy_customer(null,null,$1) as id",[prices])).rows[0].id;});
afterEach(async()=>{await db.exec("rollback");});
async function save(data={},id=null,version=null,key=randomUUID()){return (await db.query("select public.save_dairy_dispatch($1,$2,$3,$4) as id",[id,version,key,{...base,customer_id:customer,...data}])).rows[0].id;}
async function value(id){return (await db.query("select *,estimated_total::text as total from dairy_dispatch_valuations where dispatch_id=$1",[id])).rows[0];}
async function rejects(fn,code){await db.exec("savepoint error_expected");await assert.rejects(fn,error=>error.code===code);await db.exec("rollback to savepoint error_expected");}
test("despacho calcula hormas por kg y paquetes por unidad sin modificar stock",async()=>{
 const id=await save();assert.equal((await value(id)).total,"5337.50");
 assert.equal((await db.query("select count(*)::int n from commercial_stock_accounts")).rows[0].n,0);
 const event=(await db.query("select after_data,actor_id from dairy_dispatch_events where dispatch_id=$1",[id])).rows[0];assert.equal(event.actor_id,ids.admin);assert.equal(event.after_data.customer_name,"Cliente real");assert.equal(Object.hasOwn(event.after_data,"estimated_total"),false);assert.equal(Object.hasOwn(event.after_data,"provolone_price_per_kg"),false);
});
test("reintento no duplica y la clave no acepta otro contenido",async()=>{
 const key=randomUUID();const id=await save({},null,null,key);assert.equal(await save({},null,null,key),id);await rejects(()=>save({provolone_count:3},null,null,key),"22023");
 assert.equal((await db.query("select count(*)::int n from dairy_dispatch_events")).rows[0].n,1);
});
test("correccion mantiene precios y nombre originales y rechaza version vieja",async()=>{
 const id=await save();await db.query("select public.save_dairy_customer($1,1,$2)",[customer,{...prices,name:"Otro nombre",provolone_price_per_kg:"900"}]);
 await save({provolone_kg:"11"},id,1);assert.equal((await value(id)).total,"5600.00");
 assert.equal((await db.query("select customer_name from dairy_dispatches where id=$1",[id])).rows[0].customer_name,"Cliente real");
 await rejects(()=>save({},id,1),"40001");assert.equal((await db.query("select count(*)::int n from dairy_dispatch_events")).rows[0].n,2);
});
test("cambiar cliente toma tarifas del nuevo cliente",async()=>{
 const id=await save();const other=(await db.query("select public.save_dairy_customer(null,null,$1) id",[{...prices,name:"Segundo",provolone_price_per_kg:"600"}])).rows[0].id;
 await save({customer_id:other},id,1);assert.equal((await value(id)).total,"8375.00");
});
test("salidas internas sin cliente ni ventas; Fundicion pendiente sin precio normal",async()=>{
 for(const destination of ["consumption","discard","portioning"]){const id=await save({destination,customer_id:null,portion_count:0,portion_kg:null});const valuation=await value(id);assert.equal(valuation.valuation_status,"not_sale");assert.equal(valuation.total,"0.00");assert.equal(valuation.provolone_price_per_kg,null);}
 const id=await save({destination:"melting",customer_id:null});assert.equal((await value(id)).valuation_status,"pending");assert.equal((await value(id)).provolone_price_per_kg,null);
});
test("faltantes de kilos o precio quedan pendientes, paquetes no necesitan kg para valorarse",async()=>{
 const id=await save({provolone_kg:null});assert.equal((await value(id)).total,null);
 const packages=await save({provolone_count:0,provolone_kg:null,parmesan_count:0,parmesan_kg:null,portion_kg:null});assert.equal((await value(packages)).total,"300.00");
 await db.query("select public.save_dairy_customer($1,1,$2)",[customer,{...prices,parmesan_price_per_kg:null}]);assert.equal((await value(await save())).valuation_status,"pending");
});
test("rechaza cantidades, pesos, fechas y precios inyectados sin dejar registros",async()=>{
 for(const data of [{provolone_count:-1},{provolone_kg:"2.1234"},{dispatch_date:"2026-02-30"},{estimated_total:1},{provolone_count:0},{destination:"consumption"},{destination:"portioning",customer_id:null}])await rejects(()=>save(data),data.provolone_count===0||data.destination==="portioning"?"23514":"22023");
 assert.equal((await db.query("select count(*)::int n from dairy_dispatches")).rows[0].n,0);
});
test("cliente inactivo no permite nuevos despachos pero conserva correcciones historicas",async()=>{
 const id=await save();await db.query("select public.save_dairy_customer($1,1,$2)",[customer,{...prices,active:false}]);await rejects(()=>save(),"22023");await save({provolone_count:3},id,1);
});
test("reparto y cobranzas no leen ni operan; anonimo tampoco; admin no altera tablas",async()=>{
 const id=await save();await rejects(()=>db.query("delete from dairy_dispatches where id=$1",[id]),"42501");await rejects(()=>db.query("update dairy_dispatch_valuations set estimated_total=1 where dispatch_id=$1",[id]),"42501");await rejects(()=>db.query("delete from dairy_dispatch_events"),"42501");
 for(const role of ["reparto","cobranzas"]){await actor(db,role);for(const table of ["dairy_dispatches","dairy_dispatch_events","dairy_dispatch_valuations"])assert.equal((await db.query(`select * from public.${table}`)).rows.length,0);await rejects(()=>save(),"42501");}
 await db.exec("reset role;set role anon");await rejects(()=>db.query("select * from public.dairy_dispatches"),"42501");await rejects(()=>save(),"42501");
});
test("formulario normaliza kilos y limpia cliente para destinos internos",()=>{
 const form=changes=>new Map(Object.entries({...base,customer_id:customer,...changes}));assert.equal(dispatchData(form({provolone_kg:"10,125"})).provolone_kg,"10.125");assert.equal(dispatchData(form({destination:"consumption"})).customer_id,null);
 for(const changes of [{provolone_count:"1.5"},{dispatch_date:"2026-02-30"},{provolone_count:0},{destination:"portioning"}])assert.throws(()=>dispatchData(form(changes)));
});
