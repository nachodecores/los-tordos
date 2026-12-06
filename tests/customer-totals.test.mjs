import test from 'node:test';
import assert from 'node:assert/strict';
import {customerTotals,roundedSalesTotals} from '../src/lib/admin/customer-ranking.mjs';
import {incomePeriod,salesPeriodStatus,salesMonthLabel} from '../src/lib/admin/dashboard.mjs';
test('total de clientes suma kg y facturacion exactos sin perder precision',()=>{
 const result=customerTotals([{kg:'1.125',amount:'1234567890123456.78',pending_weights:'0',pending_values:'0'},{kg:'2.875',amount:'0.22',pending_weights:'0',pending_values:'0'}]);
 assert.equal(result.kg,'4.000');assert.equal(result.amount,'1234567890123457.00');assert.equal(result.pendingValues,false);
});
test('resumen redondea cada 50 kg y miles de pesos sin alterar detalle exacto',()=>{
 assert.deepEqual(roundedSalesTotals({kg:'124.999',amount:'1499.99'}),{kg:'100',amount:'1000'});
 assert.deepEqual(roundedSalesTotals({kg:'125.000',amount:'1500.00'}),{kg:'150',amount:'2000'});
 assert.equal(roundedSalesTotals({kg:'174.999',amount:'0.00'}).kg,'150');
 assert.equal(roundedSalesTotals({kg:'175.000',amount:'0.00'}).kg,'200');
 assert.deepEqual(roundedSalesTotals({kg:'0.000',amount:'0.00'}),{kg:'0',amount:'0'});
 assert.deepEqual(roundedSalesTotals({kg:null,amount:null}),{kg:null,amount:null});
 assert.equal(roundedSalesTotals({kg:'1.000',amount:'1234567890123456.78'}).amount,'1234567890123000');
});
test('totales distinguen mes vacio, datos desconocidos y suma parcial',()=>{
 assert.deepEqual(customerTotals([]),{kg:'0.000',amount:'0.00',pendingWeights:false,pendingValues:false});
 const unknown={kg:null,amount:null,pending_weights:'1',pending_values:'1'};
 assert.equal(customerTotals([unknown]).amount,null);
 const partial=customerTotals([unknown,{kg:'1.000',amount:'450.00',pending_weights:'0',pending_values:'0'}]);
 assert.equal(partial.amount,'450.00');assert.equal(partial.pendingValues,true);
});
test('mes unificado acepta enlaces antiguos y prioriza nuevo parametro',()=>{
 const now=new Date('2026-12-02T12:00:00Z');
 assert.equal(incomePeriod({month:'2026-10',income_month:'2026-09',ranking_month:'2026-08'},now).month,'2026-10');
 assert.equal(incomePeriod({ranking_month:'2026-08'},now).month,'2026-08');
});
test('estado mensual cierra al cambiar el mes en Montevideo, independiente de cargas pendientes',()=>{
 assert.equal(salesPeriodStatus('2026-11',new Date('2026-12-04T12:00:00Z')),'Completo');
 assert.equal(salesPeriodStatus('2026-12',new Date('2026-12-04T12:00:00Z')),'Parcial');
 assert.equal(salesPeriodStatus('2027-01',new Date('2026-12-04T12:00:00Z')),'Parcial');
 assert.equal(salesPeriodStatus('2026-12',new Date('2027-01-01T02:59:59Z')),'Parcial');
 assert.equal(salesPeriodStatus('2026-12',new Date('2027-01-01T03:00:00Z')),'Completo');
});
test('solo mes actual usa nombre completo sin anio, con corte horario de Uruguay',()=>{
 const now=new Date('2026-12-04T12:00:00Z');
 assert.equal(salesMonthLabel('2026-12',now),'Diciembre');
 assert.equal(salesMonthLabel('2026-11',now),'Nov 2026');
 assert.equal(salesMonthLabel('2025-12',now),'Dic 2025');
 assert.equal(salesMonthLabel('2027-01',now),'Ene 2027');
 assert.equal(salesMonthLabel('2026-12',new Date('2027-01-01T02:59:59Z')),'Diciembre');
 assert.equal(salesMonthLabel('2026-12',new Date('2027-01-01T03:00:00Z')),'Dic 2026');
});

test('ventas abre el ultimo mes completo segun la hora de Montevideo',()=>{
 assert.equal(incomePeriod({},new Date('2026-12-06T12:00:00Z')).month,'2026-11');
 assert.equal(incomePeriod({},new Date('2027-01-01T02:59:59Z')).month,'2026-11');
 assert.equal(incomePeriod({},new Date('2027-01-01T03:00:00Z')).month,'2026-12');
 assert.equal(incomePeriod({month:'2027-01'},new Date('2027-01-02T12:00:00Z')).month,'2027-01');
});
