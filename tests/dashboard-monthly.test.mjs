import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {dashboardPeriod} from '../src/lib/admin/dashboard.mjs';
let db,customer;
const base={dispatch_date:'2026-01-10',destination:'customer',provolone_count:2,provolone_kg:'10.125',parmesan_count:1,parmesan_kg:'5.250',portion_count:0,portion_kg:null};
before(async()=>{db=await database();});after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');customer=(await db.query('select public.save_dairy_customer(null,null,$1) id',[{name:'Cliente',active:true}])).rows[0].id;});afterEach(async()=>{await db.exec('rollback');});
async function save(data={}){return(await db.query('select public.save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{...base,customer_id:customer,...data}])).rows[0].id;}
async function report(start='2026-01-01',end='2026-03-31'){return(await db.query('select public.commercial_dashboard_monthly($1,$2) result',[start,end])).rows[0].result;}
async function rejects(fn,code){await db.exec('savepoint error_expected');await assert.rejects(fn,error=>error.code===code);await db.exec('rollback to savepoint error_expected');}
test('meses ordenados con huecos en cero, series separadas y kg totales exactos',async()=>{
 await save();await save({dispatch_date:'2026-03-15',provolone_count:1,provolone_kg:'4.750'});
 const rows=await report();assert.deepEqual(rows.map(row=>row.month),['2026-01-01','2026-02-01','2026-03-01']);
 assert.equal(rows[0].provolone_count,'2');assert.equal(rows[0].parmesan_count,'1');assert.equal(rows[0].total_kg,'15.375');
 assert.equal(rows[1].dispatches,'0');assert.equal(rows[1].provolone_count,'0');assert.equal(rows[1].total_kg,'0');assert.equal(rows[2].total_kg,'10.000');
});
test('respeta limites parciales del periodo y excluye bajas, paquetes y salidas internas',async()=>{
 await save({dispatch_date:'2026-01-01'});await save({dispatch_date:'2026-01-31'});
 await save({dispatch_date:'2026-02-04'});
 for(const destination of ['portioning','consumption','discard','melting'])await save({destination,customer_id:null});
 await save({provolone_count:0,provolone_kg:null,parmesan_count:0,parmesan_kg:null,portion_count:3});
 const id=await save();await db.query('select public.delete_dairy_dispatch_row($1,1)',[id]);
 const rows=await report('2026-01-05','2026-02-03');assert.equal(rows[0].dispatches,'1');assert.equal(rows[1].dispatches,'0');
 const full=await report();assert.equal(full[0].provolone_count,'4');assert.equal(full[0].parmesan_count,'2');
});
test('peso totalmente desconocido queda null y no simula cero; peso parcial se identifica',async()=>{
 await save({provolone_kg:null});let row=(await report())[0];assert.equal(row.provolone_kg,null);assert.equal(row.parmesan_kg,'5.250');assert.equal(row.total_kg,null);assert.equal(row.pending_weights,'1');
 await save();row=(await report())[0];assert.equal(row.provolone_kg,'10.125');assert.equal(row.total_kg,'20.625');assert.equal(row.pending_weights,'1');
});
test('solo admin accede y periodos excesivos o invertidos se rechazan',async()=>{
 await rejects(()=>report('2026-12-01','2026-01-01'),'22023');await rejects(()=>report('2000-01-01','2026-01-01'),'22023');
 for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>report(),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>report(),'42501');
 assert.ok(dashboardPeriod({period:'custom',from:'2000-01-01',to:'2026-01-01'}).error);
});
