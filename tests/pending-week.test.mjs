import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPendingWeek} from '../src/lib/production/pending-week.mjs';
function client(rows,date='2026-12-04'){
 return {from(){return {select(){return this;},is(key,value){assert.equal(key,'deleted_at');assert.equal(value,null);return this;},order(){return this;},async limit(){return {data:date?[{dispatch_date:date}]:[]};},eq(key,value){assert.equal(key,'dispatch_date');assert.equal(value,date);return this;},async range(from,to){return {data:rows.slice(from,to+1)};}};}};
}
test('ultimo despacho incluye filas entregadas y no depende de la semana calendario',async()=>{
 const rows=[{provolone_count:20,parmesan_count:5,delivered:true},{provolone_count:10,parmesan_count:2,delivered:false}];
 assert.deepEqual((await loadPendingWeek(client(rows))).data,{provolone:30,parmesan:7});
 rows[1].delivered=true;
 assert.deepEqual((await loadPendingWeek(client(rows))).data,{provolone:0,parmesan:0});
 rows[0].delivered=false;
 assert.deepEqual((await loadPendingWeek(client(rows))).data,{provolone:30,parmesan:7});
});
test('suma todas las paginas y solo pone cero si todas estan entregadas',async()=>{
 const rows=Array.from({length:501},(_,index)=>({provolone_count:2,parmesan_count:1,delivered:index!==500}));
 assert.deepEqual((await loadPendingWeek(client(rows))).data,{provolone:1002,parmesan:501});
 assert.deepEqual((await loadPendingWeek(client([],null))).data,{provolone:0,parmesan:0});
});