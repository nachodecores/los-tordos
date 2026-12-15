import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {newRequestKey} from '../src/lib/commercial/request-key.mjs';
test('cada formulario tiene una clave nueva, también en teléfonos conectados por HTTP local',()=>{
 const localApi={getRandomValues:array=>webcrypto.getRandomValues(array)};
 const keys=Array.from({length:50},()=>newRequestKey(localApi));
 assert.equal(new Set(keys).size,50);
 for(const key of keys)assert.match(key,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
 assert.match(newRequestKey(webcrypto),/^[a-f0-9-]{36}$/);
});
