import test from 'node:test';
import assert from 'node:assert/strict';
import {recentWeeklyAverages} from '../src/lib/admin/weekly-averages.mjs';
const week=(date,p,q)=>({week_start:date,provolone_count:String(p),parmesan_count:String(q)});
test('promedio usa ultimas tres semanas incluyendo ceros sin mezclar quesos',()=>{
 const rows=[week('2026-11-09',999,999),week('2026-11-16',90,20),week('2026-11-23',0,0),week('2026-11-30',60,10)];
 assert.deepEqual(recentWeeklyAverages(rows),{weeks:3,provolone:'50.0',parmesan:'10.0'});
 assert.deepEqual(recentWeeklyAverages([...rows].reverse()),recentWeeklyAverages(rows));
});
test('menos de tres semanas usa las disponibles y no inventa cero sin datos',()=>{
 assert.deepEqual(recentWeeklyAverages([]),{weeks:0,provolone:null,parmesan:null});
 assert.deepEqual(recentWeeklyAverages(null),{weeks:0,provolone:null,parmesan:null});
 assert.deepEqual(recentWeeklyAverages([week('2026-11-30',18,4)]),{weeks:1,provolone:'18.0',parmesan:'4.0'});
 assert.deepEqual(recentWeeklyAverages([week('2026-11-23',18,4),week('2026-11-30',19,5)]),{weeks:2,provolone:'18.5',parmesan:'4.5'});
});