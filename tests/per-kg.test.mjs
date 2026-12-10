import test from 'node:test';
import assert from 'node:assert/strict';
import {amountPerKg} from '../src/lib/admin/per-kg.mjs';
test('cocientes por kg conservan signo y precision y no dividen por cero',()=>{
 assert.equal(amountPerKg('390000.00','1000.000'),'390.00');
 assert.equal(amountPerKg('300000.00','1000.000'),'300.00');
 assert.equal(amountPerKg('90000.00','1000.000'),'90.00');
 assert.equal(amountPerKg('-90000.00','1000.000'),'-90.00');
 assert.equal(amountPerKg('1.00','0.450'),'2.22');
 assert.equal(amountPerKg('0.00','1.000'),'0.00');
 assert.equal(amountPerKg('10.00','0.000'),null);
 assert.equal(amountPerKg(null,'1.000'),null);
});
