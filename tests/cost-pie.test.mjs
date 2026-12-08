import test from 'node:test';
import assert from 'node:assert/strict';
import {costSlices} from '../src/lib/admin/costs.mjs';
test('torta conserva cada concepto positivo, ordena importes exactos y excluye ceros y faltantes',()=>{
 const rows=[{key:'a',label:'Leche',amount:'100.00'},{key:'b',label:'Flete',amount:'50.00'},{key:'c',label:'Compras',amount:'0.00'},{key:'d',label:'Otros',amount:null}];
 const slices=costSlices(rows);assert.deepEqual(slices.map(row=>row.id),['a','b']);assert.equal(slices[0].amount,'100.00');assert.equal(slices[0].fraction,2/3);assert.equal(slices[1].fraction,1/3);
 assert.deepEqual(costSlices([]),[]);assert.deepEqual(costSlices([{key:'zero',amount:'0.00'}]),[]);
});
test('el orden no pierde centesimos para importes grandes',()=>{
 const slices=costSlices([{key:'a',label:'A',amount:'1234567890123456.77'},{key:'b',label:'B',amount:'1234567890123456.78'}]);
 assert.equal(slices[0].id,'b');assert.equal(slices.length,2);
});
