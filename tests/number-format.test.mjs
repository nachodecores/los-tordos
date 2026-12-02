import test from 'node:test';
import assert from 'node:assert/strict';
import {formatDecimal,formatKg,formatMoney} from '../src/lib/commercial/format.mjs';
test('UYU sin decimales, kg con dos, redondeo exacto con acarreo',()=>{
 assert.equal(formatMoney('395.49'),'UYU 395');assert.equal(formatMoney('395.50'),'UYU 396');
 assert.equal(formatKg('5'),'5,00');assert.equal(formatKg('12.125'),'12,13');assert.equal(formatKg('999.995'),'1.000,00');
 assert.equal(formatKg('1234567890123456.995'),'1.234.567.890.123.457,00');
 assert.equal(formatDecimal('5.063',2,false),'5,06');assert.equal(formatDecimal('',0),'');assert.equal(formatKg(null),'Sin peso');
});
