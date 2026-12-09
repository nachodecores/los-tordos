import test from 'node:test';
import assert from 'node:assert/strict';
import {customerIncomeSlices} from '../src/lib/admin/customer-income-pie.mjs';
const row=(id,amount)=>({customer_id:String(id),name:'Cliente '+id,amount,kg:'1.000',pending_weights:'0',pending_values:'0'});
test('ordena por facturacion y agrupa despues del cuarto sin perder centesimos',()=>{
 const rows=Array.from({length:10},(_,i)=>row(i+1,`${i+1}.01`));
 const slices=customerIncomeSlices(rows);
 assert.deepEqual(slices.slice(0,4).map(s=>s.id),['10','9','8','7']);
 assert.equal(slices.length,5);assert.equal(slices[4].name,'Otros');assert.equal(slices[4].amount,'21.06');
 assert.deepEqual(slices[4].customers.map(customer=>customer.customer_id),['6','5','4','3','2','1']);
 assert.ok(Math.abs(slices.reduce((sum,s)=>sum+s.fraction,0)-1)<1e-12);
 assert.equal(rows[0].customer_id,'1');
});
test('sin importes no inventa cero y sin excedentes no agrega Otros',()=>{
 assert.deepEqual(customerIncomeSlices([]),[]);
 assert.deepEqual(customerIncomeSlices([row(1,null),row(2,'0.00')]),[]);
 const single=customerIncomeSlices([row(1,'1234567890123456.78')]);
 assert.equal(single[0].amount,'1234567890123456.78');assert.equal(single[0].percent,'100,00 %');assert.equal(single[0].fraction,1);
 assert.equal(customerIncomeSlices(Array.from({length:4},(_,i)=>row(i,'10.00'))).length,4);
});
test('Otros agrega los kg exactos y conserva la advertencia por pesos faltantes',()=>{
 const rows=Array.from({length:7},(_,i)=>({...row(i,String(10-i)+'.00'),kg:i===6?null:'1.125',pending_weights:i===6?'1':'0'}));
 const other=customerIncomeSlices(rows).at(-1);
 assert.equal(other.name,'Otros');assert.equal(other.kg,'2.250');assert.equal(other.pendingWeights,true);
 assert.equal(customerIncomeSlices([row(1,'10.00')])[0].kg,'1.000');
});
