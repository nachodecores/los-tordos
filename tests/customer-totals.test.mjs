import test from 'node:test';
import assert from 'node:assert/strict';
import {customerTotals} from '../src/lib/admin/customer-ranking.mjs';
import {incomePeriod} from '../src/lib/admin/dashboard.mjs';
test('total de clientes suma kg y facturacion exactos sin perder precision',()=>{
 const result=customerTotals([{kg:'1.125',amount:'1234567890123456.78',pending_weights:'0',pending_values:'0'},{kg:'2.875',amount:'0.22',pending_weights:'0',pending_values:'0'}]);
 assert.equal(result.kg,'4.000');assert.equal(result.amount,'1234567890123457.00');assert.equal(result.pendingValues,false);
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
