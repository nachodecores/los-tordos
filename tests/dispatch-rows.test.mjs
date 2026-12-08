import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchRows} from '../src/lib/production/dispatch-rows.mjs';
test('una fila guardada conserva su clave y deja de ser un formulario nuevo',()=>{
 const row={id:'saved',request_key:'draft',provolone_kg:'12.50'};
 const result=dispatchRows([],[row],['draft']);
 assert.equal(result.length,1);assert.equal(result[0].key,'draft');assert.equal(result[0].initial,row);
 assert.deepEqual(dispatchRows([row],[row],['draft']),result);
});
test('conserva filas pendientes, correcciones locales y orden por kilos sin resucitar eliminadas',()=>{
 const old={id:'a',request_key:'a',provolone_kg:'10'},updated={...old,provolone_kg:'30'},other={id:'b',request_key:'b',provolone_kg:'20'};
 const result=dispatchRows([old,other],[updated],['new']);
 assert.deepEqual(result.map(row=>row.key),['a','b','new']);assert.equal(result[0].initial,updated);
 assert.deepEqual(dispatchRows([old,other],[updated],[],['a']).map(row=>row.key),['b']);
});
