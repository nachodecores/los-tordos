import test from "node:test";
import assert from "node:assert/strict";
import {historyCursor,loadDispatchHistory} from "../src/lib/production/dispatch-history.mjs";
function client(rows,{fail=false}={}){
 return {from(){let filtered=[...rows],first=0,last=Infinity;
  const query={select(){return query;},order(){return query;},is(key,value){filtered=filtered.filter(row=>(row[key]??null)===value);return query;},gte(key,value){filtered=filtered.filter(row=>row[key]>=value);return query;},lt(key,value){filtered=filtered.filter(row=>row[key]<value);return query;},range(a,b){first=a;last=b;return query;},limit(n){last=n-1;return query;},then(resolve){return Promise.resolve(fail?{error:{code:"42501"}}:{data:filtered.slice(first,last+1)}).then(resolve);}};
  return query;
 }};
}
test("historico incluye toda la fecha de corte y siguiente pagina sin repetir fechas",async()=>{
 const rows=[...Array.from({length:15},(_,id)=>({id,dispatch_date:"2026-11-27"})),...Array.from({length:20},(_,id)=>({id:id+15,dispatch_date:"2026-11-20"})),{id:99,dispatch_date:"2026-11-13"}];
 const first=await loadDispatchHistory(client(rows));assert.equal(first.data.length,35);assert.equal(first.nextBefore,"2026-11-20");
 const second=await loadDispatchHistory(client(rows),first.nextBefore);assert.deepEqual(second.data,[rows.at(-1)]);assert.equal(second.nextBefore,null);
});
test("una tabla grande se carga completa aun superando el limite por consulta",async()=>{
 const rows=Array.from({length:701},(_,id)=>({id,dispatch_date:"2026-11-27"}));
 assert.equal((await loadDispatchHistory(client(rows))).data.length,701);
});
test("historico vacio, errores y fechas invalidas no se confunden",async()=>{
 assert.deepEqual(await loadDispatchHistory(client([])),{data:[],nextBefore:null});
 assert.equal((await loadDispatchHistory(client([],{fail:true}))).error.code,"42501");
 assert.equal(historyCursor("2026-11-27"),"2026-11-27");
 for(const value of ["2026-02-30","invalid",["2026-11-27"],undefined])assert.equal(historyCursor(value),null);
});
test("los despachos eliminados no aparecen ni generan una pagina anterior vacia",async()=>{
 const rows=[{id:1,dispatch_date:"2026-11-27",deleted_at:null},{id:2,dispatch_date:"2026-11-20",deleted_at:"2026-11-27"}];
 const result=await loadDispatchHistory(client(rows));assert.deepEqual(result.data,[rows[0]]);assert.equal(result.nextBefore,null);
});
