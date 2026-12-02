import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {rankCustomers,customerShares} from '../src/lib/admin/customer-ranking.mjs';
import {rankingPeriod} from '../src/lib/admin/dashboard.mjs';
let db;
before(async()=>{db=await database();});after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});afterEach(async()=>{await db.exec('rollback');});
async function customer(name,price){return(await db.query('select public.save_dairy_customer(null,null,$1) id',[{name,active:true,provolone_price_per_kg:price,parmesan_price_per_kg:'200',portion_price_per_package:'100'}])).rows[0].id;}
async function save(id,data={}){return(await db.query('select public.save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{dispatch_date:'2026-11-05',destination:'customer',customer_id:id,provolone_count:2,provolone_kg:'10',parmesan_count:1,parmesan_kg:'5',portion_count:3,portion_kg:'1.3',...data}])).rows[0].id;}
async function report(){return(await db.query("select public.commercial_dashboard_customers('2026-11-01','2026-11-30') result")).rows[0].result;}
test('ranking cambia entre kg y facturacion, usando precios historicos sin paquetes',async()=>{
 const a=await customer('Cliente A','100'),b=await customer('Cliente B','300');
 await save(a);await save(b,{provolone_kg:'8',parmesan_count:0,parmesan_kg:null});
 await db.query('select public.save_dairy_customer($1,1,$2)',[a,{name:'Cliente A',active:false,provolone_price_per_kg:'999'}]);
 const rows=await report();assert.equal(rows.length,2);assert.equal(rows.find(row=>row.customer_id===a).amount,'2000.00');
 assert.equal(rankCustomers(rows,'kg')[0].customer_id,a);assert.equal(rankCustomers(rows,'amount')[0].customer_id,b);
});
test('excluye bajas, internos, paquetes solos y fechas fuera del periodo; desconocidos al final',async()=>{
 const a=await customer('Con datos','100'),b=await customer('Sin datos',null);
 await save(a);await save(b,{provolone_kg:null,parmesan_count:0,parmesan_kg:null});
 for(const destination of ['portioning','consumption','discard','melting'])await save(null,{destination,portion_count:0,portion_kg:null});
 await save(a,{provolone_count:0,provolone_kg:null,parmesan_count:0,parmesan_kg:null});await save(a,{dispatch_date:'2026-12-01'});
 const removed=await save(a);await db.query('select public.delete_dairy_dispatch_row($1,1)',[removed]);
 const rows=await report();assert.equal(rows.find(row=>row.customer_id===a).kg,'15.000');
 const missing=rows.find(row=>row.customer_id===b);assert.equal(missing.kg,null);assert.equal(missing.amount,null);assert.equal(missing.pending_weights,'1');assert.equal(missing.pending_values,'1');assert.equal(rankCustomers(rows,'amount').at(-1).customer_id,b);
});
test('valores parciales se identifican y permisos financieros se respetan',async()=>{
 const id=await customer('Parcial',null);await save(id);const rows=await report();assert.equal(rows[0].amount,'1000.00');assert.equal(rows[0].pending_values,'1');
 for(const role of ['reparto','cobranzas']){await actor(db,role);await db.exec('savepoint expected_error');await assert.rejects(()=>report(),error=>error.code==='42501');await db.exec('rollback to savepoint expected_error');}
 await db.exec('reset role;set role anon;savepoint expected_error');await assert.rejects(()=>report(),error=>error.code==='42501');await db.exec('rollback to savepoint expected_error');
});
test('orden monetario exacto por centavos aun por encima de precision Number',()=>{
 const rows=[{customer_id:'a',name:'A',amount:'9007199254740992.01',kg:'1'},{customer_id:'b',name:'B',amount:'9007199254740992.02',kg:'2'}];
 assert.equal(rankCustomers(rows,'amount')[0].customer_id,'b');assert.equal(rows[0].customer_id,'a');
});
test('participacion usa total monetario conocido y no inventa porcentajes sin importe',()=>{
 const rows=[{customer_id:'a',amount:'100.00'},{customer_id:'b',amount:'200.00'},{customer_id:'c',amount:null}];
 const shares=customerShares(rows);assert.equal(shares.get('a'),'33,33 %');assert.equal(shares.get('b'),'66,67 %');assert.equal(shares.get('c'),null);
 assert.equal(customerShares([{customer_id:'a',amount:'0.00'}]).get('a'),null);
 const huge=customerShares([{customer_id:'a',amount:'9007199254740992.01'},{customer_id:'b',amount:'9007199254740992.02'}]);assert.equal(huge.get('a'),'50,00 %');
});
test('mes del ranking es independiente de las graficas y usa limites validos',()=>{
 const now=new Date('2026-12-01T01:00:00Z');
 assert.deepEqual(rankingPeriod({},now),{month:'2026-11',start:'2026-11-01',end:'2026-11-30'});
 assert.deepEqual(rankingPeriod({period:'custom',from:'2026-01-01',to:'2026-12-31',ranking_month:'2024-02'},now),{month:'2024-02',start:'2024-02-01',end:'2024-02-29'});
 for(const ranking_month of ['2026-13','2026-00','2026-01-01','0000-01',['2026-01']])assert.equal(rankingPeriod({ranking_month},now).month,'2026-11');
});
