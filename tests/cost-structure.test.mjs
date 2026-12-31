import test from 'node:test';
import assert from 'node:assert/strict';
import {costStructure} from '../src/lib/admin/costs.mjs';
const row=(key,amount,extra={})=>({key,label:key,amount,...extra});
const group=(result,key)=>result.groups.find(item=>item.key===key);

test('flete, ayudante, impuestos y gastos mensuales son fijos; produccion y energia variables',()=>{
 const fixed=['assistant','freight','maintenance','rent','administration','taxes','other'];
 const variable=['milk','cheesemaker','supplies','packaging','electricity','gas','purchases'];
 const result=costStructure([...fixed,...variable].map(key=>row(key,'100.00')));
 assert.equal(result.total,'1400.00');assert.equal(result.partial,false);
 assert.deepEqual(group(result,'fixed').items,fixed);assert.deepEqual(group(result,'variable').items,variable);
 assert.equal(group(result,'fixed').amount,'700.00');assert.equal(group(result,'fixed').percentage,'50.0');
 assert.equal(group(result,'variable').amount,'700.00');assert.equal(result.groups.length,2);
});

test('separa consumos de Otros sin duplicar importes y conserva ajustes manuales',()=>{
 const result=costStructure([row('other','12500.25',{automatic_consumption:'2500.10',consumption_pending:'0',manual:true}),row('milk','7500.05')]);
 assert.equal(result.total,'20000.30');assert.equal(group(result,'fixed').amount,'10000.15');
 assert.equal(group(result,'variable').amount,'10000.15');assert.ok(group(result,'variable').items.includes('Consumos'));
 assert.equal(group(result,'fixed').percentage,'50.0');
});

test('ceros no generan porcentajes falsos, importes faltantes y consumos pendientes se advierten',()=>{
 let result=costStructure([row('freight','0.00'),row('milk','0.00')]);
 assert.ok(result.groups.every(item=>item.percentage===null));assert.equal(result.partial,false);
 result=costStructure([row('milk',null),row('other','100.00',{automatic_consumption:'10.00',consumption_pending:'1'})]);
 assert.equal(result.partial,true);assert.equal(group(result,'variable').partial,true);assert.equal(result.total,'100.00');
});

test('conceptos nuevos no se clasifican arbitrariamente ni desaparecen del total',()=>{
 const result=costStructure([row('new_concept','25.00'),row('freight','75.00')]);
 assert.equal(group(result,'unclassified').amount,'25.00');assert.equal(group(result,'unclassified').percentage,'25.0');assert.equal(result.total,'100.00');
});

test('importes grandes conservan centesimos y porcentajes redondean a un decimal',()=>{
 const result=costStructure([row('freight','99999999999999.99'),row('milk','0.02')]);
 assert.equal(result.total,'100000000000000.01');assert.equal(group(result,'fixed').amount,'99999999999999.99');
 assert.equal(group(result,'fixed').percentage,'100.0');
 const thirds=costStructure([row('freight','1.00'),row('milk','2.00')]);
 assert.equal(group(thirds,'fixed').percentage,'33.3');assert.equal(group(thirds,'variable').percentage,'66.7');
});
