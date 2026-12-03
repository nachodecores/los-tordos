import test from 'node:test';
import assert from 'node:assert/strict';
import {historyCursor,loadDispatchHistory} from '../src/lib/production/dispatch-history.mjs';
test('validador compartido conserva fechas ISO y rechaza fechas inexistentes',()=>{
 assert.equal(historyCursor('2026-11-27'),'2026-11-27');
 for(const value of ['2026-02-30','invalid',['2026-11-27'],undefined])assert.equal(historyCursor(value),null);
});
function client(rows,{failAt=null}={}){
 return {from(){let first=0,last=Infinity;const orders=[];
  const query={select(){return query;},is(){return query;},order(key,{ascending=true}={}){orders.push({key,ascending});return query;},range(a,b){first=a;last=b;return query;},then(resolve){
   const sorted=rows.filter(row=>row.deleted_at==null).sort((a,b)=>{for(const {key,ascending} of orders){const comparison=String(a[key]??'').localeCompare(String(b[key]??''));if(comparison)return ascending?comparison:-comparison;}return 0;});
   return Promise.resolve(first===failAt?{error:{code:'42501'}}:{data:sorted.slice(first,last+1)}).then(resolve);
  }};return query;
 }};
}
test('lista todas las fechas de mas reciente a antigua, sin cortar el historico',async()=>{
 const rows=[{id:'3',dispatch_date:'2026-11-13'},{id:'2',dispatch_date:'2026-11-20'},{id:'1',dispatch_date:'2026-11-27'}];
 const result=await loadDispatchHistory(client(rows));assert.deepEqual(result.data.map(row=>row.id),['1','2','3']);
});
test('recupera mas de mil filas y mantiene juntas las fechas completas sin duplicados',async()=>{
 const rows=Array.from({length:1201},(_,id)=>({id:String(id).padStart(5,'0'),dispatch_date:id<701?'2026-11-27':'2026-11-20'}));
 const result=await loadDispatchHistory(client(rows));assert.equal(result.data.length,1201);assert.equal(new Set(result.data.map(row=>row.id)).size,1201);
 assert.equal(result.data.filter(row=>row.dispatch_date==='2026-11-27').length,701);
});
test('errores de paginas posteriores no muestran un historico parcial como completo',async()=>{
 const rows=Array.from({length:600},(_,id)=>({id,dispatch_date:'2026-11-27'}));
 const result=await loadDispatchHistory(client(rows,{failAt:500}));assert.equal(result.error.code,'42501');assert.equal(result.data,undefined);
 assert.deepEqual(await loadDispatchHistory(client([])),{data:[]});
});
test('excluye los despachos eliminados',async()=>{
 const rows=[{id:1,dispatch_date:'2026-11-27',deleted_at:null},{id:2,dispatch_date:'2026-11-20',deleted_at:'2026-11-27'}];
 assert.deepEqual((await loadDispatchHistory(client(rows))).data,[rows[0]]);
});
