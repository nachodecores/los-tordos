import test from 'node:test';
import assert from 'node:assert/strict';
import {currentWeek,loadPendingWeek} from '../src/lib/production/pending-week.mjs';
test('semana actual de lunes a domingo incluso al cambiar de año',()=>{
 assert.deepEqual(currentWeek('2026-12-08'),{start:'2026-12-07',end:'2026-12-14'});
 assert.deepEqual(currentWeek('2026-12-13'),currentWeek('2026-12-08'));
 assert.deepEqual(currentWeek('2027-01-01'),{start:'2026-12-28',end:'2027-01-04'});
});
test('consulta solo filas no entregadas de la semana, sin eliminadas, y suma todas las paginas',async()=>{
 const filters=[],ranges=[];
 const query={select(){return this;},is(...args){filters.push(args);return this;},eq(...args){filters.push(args);return this;},gte(...args){filters.push(args);return this;},lt(...args){filters.push(args);return this;},order(){return this;},async range(from,to){ranges.push([from,to]);return {data:from===0?Array.from({length:500},()=>({provolone_count:2,parmesan_count:1})):[{provolone_count:3,parmesan_count:4}]};}};
 const result=await loadPendingWeek({from:()=>query},'2026-12-08');
 assert.deepEqual(result.data,{provolone:1003,parmesan:504});
 assert.deepEqual(filters.slice(0,4),[['deleted_at',null],['delivered',false],['dispatch_date','2026-12-07'],['dispatch_date','2026-12-14']]);
 assert.deepEqual(ranges,[[0,499],[500,999]]);
});
