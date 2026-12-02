import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {dashboardPeriod,sumDecimal,formatQuantity} from '../src/lib/admin/dashboard.mjs';
import {dispatchDestinationOptions} from '../src/lib/production/dispatch-validation.mjs';
let db,customer;
const prices={name:'Cliente',active:true,provolone_price_per_kg:'300',parmesan_price_per_kg:'400',portion_price_per_package:'100'};
const base={dispatch_date:'2026-11-05',destination:'customer',provolone_count:2,provolone_kg:'10.125',parmesan_count:1,parmesan_kg:'5',portion_count:3,portion_kg:'1.3'};
before(async()=>{db=await database();});after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');customer=(await db.query('select public.save_dairy_customer(null,null,$1) id',[prices])).rows[0].id;});
afterEach(async()=>{await db.exec('rollback');});
async function save(data={}){return(await db.query('select public.save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),{...base,customer_id:customer,...data}])).rows[0].id;}
async function report(start='2026-11-01',end='2026-11-30'){return(await db.query('select public.commercial_dashboard($1,$2) result',[start,end])).rows[0].result;}
async function rejects(fn,code){await db.exec('savepoint error_expected');await assert.rejects(fn,error=>error.code===code);await db.exec('rollback to savepoint error_expected');}
test('suma hormas y precios historicos; excluye paquetes, bajas y salidas no comerciales',async()=>{
 await save();
 for(const destination of ['consumption','discard','portioning','melting'])await save({destination,customer_id:null,portion_count:0,portion_kg:null});
 const removed=await save();await db.query('select public.delete_dairy_dispatch_row($1,1)',[removed]);
 await save({provolone_count:0,provolone_kg:null,parmesan_count:0,parmesan_kg:null});
 await db.query('select public.save_dairy_customer($1,1,$2)',[customer,{...prices,provolone_price_per_kg:'999'}]);
 const result=await report();
 assert.equal(result.provolone_count,'2');assert.equal(result.parmesan_count,'1');assert.equal(result.provolone_kg,'10.125');assert.equal(result.parmesan_kg,'5.000');assert.equal(result.amount,'5037.50');assert.equal(result.customers,'1');assert.equal(result.pending_values,'0');assert.equal(result.dispatches,'1');
});
test('pesos o precios faltantes muestran parciales sin perder las lineas conocidas',async()=>{
 await save({provolone_kg:null});
 const other=(await db.query('select public.save_dairy_customer(null,null,$1) id',[{...prices,name:'Sin tarifa',provolone_price_per_kg:null}])).rows[0].id;
 await save({customer_id:other});
 const result=await report();assert.equal(result.pending_weights,'1');assert.equal(result.pending_values,'2');assert.equal(result.amount,'4000.00');assert.equal(result.provolone_kg,'10.125');assert.equal(result.customers,'2');
});
test('periodo incluye ambos limites y vacio devuelve ceros reales',async()=>{
 await save({dispatch_date:'2026-10-31'});await save({dispatch_date:'2026-11-01'});await save({dispatch_date:'2026-11-30'});await save({dispatch_date:'2026-12-01'});
 assert.equal((await report()).provolone_count,'4');assert.equal((await report()).customers,'1');
 const empty=await report('2025-01-01','2025-01-31');assert.equal(empty.amount,'0');assert.equal(empty.customers,'0');assert.equal(empty.pending_values,'0');
 await rejects(()=>report('2026-12-01','2026-11-01'),'22023');
});
test('indicadores financieros solo para administracion con sesion vigente',async()=>{
 await save();for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>report(),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>report(),'42501');
 await db.exec('reset role');await db.query('update staff_profiles set active=false where id=$1',[ids.admin]);await actor(db,'admin');await rejects(()=>report(),'42501');
});
test('promedios ponderados excluyen hormas sin pesar y el rendimiento estima kg elaborados',async()=>{
 await save();await save({provolone_kg:null,parmesan_count:0,parmesan_kg:null});
 const production={elaboration_date:'2026-11-03',milk_liters:'5050',provolone_count:80,parmesan_count:20};
 await db.query('select public.save_production_batch(null,null,$1)',[production]);
 const deleted=(await db.query('select public.save_production_batch(null,null,$1) id',[{...production,milk_liters:'1000'}])).rows[0].id;
 await db.query('select public.delete_production_batch($1,1)',[deleted]);
 await db.query('select public.save_production_batch(null,null,$1)',[{...production,elaboration_date:'2026-10-01'}]);
 const result=await report();assert.equal(result.provolone_weighed_count,'2');assert.equal(result.provolone_average_kg,'5.063');assert.equal(result.parmesan_average_kg,'5.000');
 assert.equal(result.milk_liters,'5050.000');assert.equal(result.estimated_production_kg,'505.000');assert.equal(result.liters_per_kg,'10.00');assert.equal(result.production_batches,'1');
 await save({provolone_count:1,provolone_kg:'8',parmesan_count:0,parmesan_kg:null});assert.equal((await report()).provolone_average_kg,'6.042');
});
test('rendimiento no se inventa si falta promedio de un queso o no hay elaboraciones',async()=>{
 await save({parmesan_count:0,parmesan_kg:null});assert.equal((await report()).liters_per_kg,null);
 await db.query('select public.save_production_batch(null,null,$1)',[{elaboration_date:'2026-11-03',milk_liters:'1000',provolone_count:80,parmesan_count:1}]);
 const result=await report();assert.equal(result.liters_per_kg,null);assert.equal(result.parmesan_average_kg,null);assert.equal(result.estimated_production_kg,null);
});
test('periodos usan Montevideo, soportan bisiesto, cambio de anio y fechas personalizadas',()=>{
 assert.deepEqual(dashboardPeriod({period:'month'},new Date('2026-03-01T01:00:00Z')),{kind:'month',start:'2026-02-01',end:'2026-02-28',error:null});
 assert.deepEqual(dashboardPeriod({period:'last12'},new Date('2026-03-01T01:00:00Z')),{kind:'last12',start:'2025-03-01',end:'2026-02-28',error:null});
 assert.deepEqual(dashboardPeriod({},new Date('2026-11-30T12:00:00Z')),{kind:'history',start:'2026-11-01',end:'2026-11-30',error:null});
 assert.deepEqual(dashboardPeriod({},new Date('2027-01-15T12:00:00Z')),{kind:'history',start:'2026-11-01',end:'2027-01-31',error:null});
 assert.equal(dashboardPeriod({},new Date('2024-02-20T12:00:00Z')).end,'2024-02-29');
 assert.equal(dashboardPeriod({period:'previous'},new Date('2026-01-10T12:00:00Z')).start,'2025-12-01');
 assert.equal(dashboardPeriod({period:'custom',from:'2026-11-01',to:'2026-11-30'}).error,null);
 for(const params of [{from:'2026-02-30',to:'2026-03-01'},{from:'2026-12-01',to:'2026-11-01'},{}])assert.ok(dashboardPeriod({period:'custom',...params}).error);
});
test('totales decimales no pierden precision y Descarte solo se conserva en antecedentes',()=>{
 assert.equal(sumDecimal(['9999999999999.999','0.001'],3),'10000000000000.000');
 assert.equal(formatQuantity('1234.500'),'1.234,5');
 assert.equal(dispatchDestinationOptions().some(([key])=>key==='discard'),false);
 assert.equal(dispatchDestinationOptions().some(([key])=>key==='portioning'),true);
 assert.equal(dispatchDestinationOptions('discard').some(([key])=>key==='discard'),true);
});
