import test from 'node:test';
import assert from 'node:assert/strict';
import {costSlices,groupedCostRows} from '../src/lib/admin/costs.mjs';
test('agrupación visual conserva importes y no modifica conceptos originales',()=>{
 const rows=[{key:'electricity',amount:'6000.10'},{key:'gas',amount:'4000.20'},{key:'supplies',amount:'10000.00'},{key:'packaging',amount:'2000.00'},{key:'maintenance',amount:'6000.00'},{key:'other',amount:'10000.00'},{key:'milk',label:'Leche',amount:'378000.00'}];
 const before=JSON.stringify(rows),grouped=groupedCostRows(rows);
 assert.deepEqual(grouped.map(row=>row.amount),['10000.30','12000.00','16000.00','378000.00']);
 assert.deepEqual(grouped.map(row=>row.label),['Energía','Insumos varios','Mantenimiento y otros gastos','Leche']);
 assert.equal(JSON.stringify(rows),before);
 assert.equal(groupedCostRows([{key:'gas',amount:null}])[0].amount,null);
});
test('torta conserva cada concepto positivo, ordena importes exactos y excluye ceros y faltantes',()=>{
 const rows=[{key:'a',label:'Leche',amount:'100.00'},{key:'b',label:'Flete',amount:'50.00'},{key:'c',label:'Compras',amount:'0.00'},{key:'d',label:'Otros',amount:null}];
 const slices=costSlices(rows);assert.deepEqual(slices.map(row=>row.id),['a','b']);assert.equal(slices[0].amount,'100.00');assert.equal(slices[0].fraction,2/3);assert.equal(slices[1].fraction,1/3);
 assert.deepEqual(costSlices([]),[]);assert.deepEqual(costSlices([{key:'zero',amount:'0.00'}]),[]);
});
test('el orden no pierde centesimos para importes grandes',()=>{
 const slices=costSlices([{key:'a',label:'A',amount:'1234567890123456.77'},{key:'b',label:'B',amount:'1234567890123456.78'}]);
 assert.equal(slices[0].id,'b');assert.equal(slices.length,2);
});
test('mano de obra agrupa sueldos y conserva el desglose incluyendo ceros y faltantes',()=>{
 const rows=[{key:'assistant',label:'Ayudante',amount:'60000.00'},{key:'cheesemaker',label:'Maestra',amount:'52500.00'},{key:'electricity',label:'Electricidad',amount:'0.00'},{key:'gas',label:'Gas',amount:null}];
 const grouped=groupedCostRows(rows);
 assert.equal(grouped[0].label,'Mano de obra');
 assert.equal(grouped[0].amount,'112500.00');
 assert.deepEqual(grouped[0].items,rows.slice(0,2));
 assert.deepEqual(grouped[1].items,rows.slice(2));
});
