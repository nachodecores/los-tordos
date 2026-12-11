import test from 'node:test';
import assert from 'node:assert/strict';
import {deliveryWeightWarning} from '../src/lib/production/delivery-warning.mjs';
test('advierte los productos con unidades y kg pendientes',()=>{
 const warning=deliveryWeightWarning({provolone_count:2,provolone_kg:null,parmesan_count:'1',parmesan_kg:' ',portion_count:0});
 assert.match(warning,/Provolone, Parmesano/);
 assert.doesNotMatch(warning,/Fraccionado/);
 assert.match(warning,/Confirmás/);
 assert.match(deliveryWeightWarning({portion_count:3}),/Fraccionado/);
});
test('sin unidades o con pesos cargados no pide confirmacion',()=>{
 assert.equal(deliveryWeightWarning({provolone_count:0,provolone_kg:null}),null);
 assert.equal(deliveryWeightWarning({provolone_count:'2',provolone_kg:'6.500',parmesan_count:1,parmesan_kg:'6,1'}),null);
 assert.equal(deliveryWeightWarning({}),null);
});
