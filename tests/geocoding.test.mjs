import test from 'node:test';
import assert from 'node:assert/strict';
import {addressQuery,findAddress} from '../src/lib/geo/geocoding.mjs';

const street={idCalle:8855,nomVia:'AVENIDA 18 DE JULIO',departamento:'MONTEVIDEO'};
const portal={...street,type:'CALLEyPORTAL',address:'AVENIDA 18 DE JULIO 1360',portalNumber:1360,lat:-34.905696,lng:-56.186173,state:1,stateMsg:''};
function lookup({candidates=[street],addresses=[portal],status=200}={}){
 const calls=[];
 return {calls,fetchImpl:async(url,options)=>{
  calls.push({url:new URL(url),options});
  return new Response(JSON.stringify(url.includes('/find?')?addresses:candidates),{status});
 }};
}
test('calle y puerta se separan sin confundir el dia del nombre ni el apartamento',()=>{
 assert.deepEqual(addressQuery('18 de Julio 1360, Montevideo'),{street:'18 de Julio',door:1360,letter:''});
 assert.equal(addressQuery('18 de Julio 1360 apto 4').door,1360);
 assert.deepEqual(addressQuery('Canelones 1200 B'),{street:'Canelones',door:1200,letter:'B'});
 for(const address of ['','Montevideo','18 de Julio','Av 1234',null,'A'.repeat(501)])assert.throws(()=>addressQuery(address));
});
test('identifica calle y consulta puerta exacta, sin enviar apartamento ni usar primer POI',async()=>{
 const mock=lookup({candidates:[{idCalle:8105,nomVia:'AVENIDA GENERAL GARZON',departamento:'MONTEVIDEO'},street]});
 const results=await findAddress('18 de Julio 1360 apto 4',mock);
 assert.equal(results.length,1);assert.equal(results[0].approximate,false);
 assert.deepEqual(results[0].point,[-56.186173,-34.905696]);
 assert.equal(mock.calls[1].url.searchParams.get('idcalle'),'8855');
 assert.equal(mock.calls[1].url.searchParams.get('portal'),'1360');
 assert.ok(!mock.calls[0].url.search.includes('apto'));
 assert.equal(mock.calls[0].options.cache,'no-store');
});
test('descarta otros departamentos, centroides de calle, otra puerta y coordenadas invalidas',async()=>{
 const mock=lookup({addresses:[{...portal,departamento:'ROCHA'},{...portal,type:'CALLE',portalNumber:0},{...portal,portalNumber:1350},{...portal,lat:null},{...portal,lng:Infinity},{...portal,nomVia:'18 DE DICIEMBRE'}]});
 assert.deepEqual(await findAddress('18 de Julio 1360',mock),[]);
});
test('no consulta puertas para calles cuyos nombres no coinciden',async()=>{
 const mock=lookup({candidates:[{...street,nomVia:'AVENIDA 18 DE DICIEMBRE'},{...street,departamento:'ROCHA'}]});
 assert.deepEqual(await findAddress('18 de Julio 1360',mock),[]);assert.equal(mock.calls.length,1);
});
test('marca aproximaciones y estados desconocidos para revision, sin ocultar incertidumbre',async()=>{
 for(const value of [{state:2,stateMsg:'Aproximado'},{state:99,stateMsg:''},{state:1,stateMsg:'Portal cercano'}]){
  assert.equal((await findAddress('18 de Julio 1360',lookup({addresses:[{...portal,...value}]})))[0].approximate,true);
 }
});
test('exige la letra de puerta y elimina resultados duplicados',async()=>{
 const results=await findAddress('18 de Julio 1360 B',lookup({addresses:[{...portal,letra:'A'},{...portal,letra:'B'},{...portal,letra:'B'}]}));
 assert.equal(results.length,1);
});
test('fallos y respuestas invalidas no se convierten en una ubicacion',async()=>{
 await assert.rejects(()=>findAddress('18 de Julio 1360',lookup({status:503})),/no está disponible/);
 await assert.rejects(()=>findAddress('18 de Julio 1360',{fetchImpl:async()=>new Response('{}')}),/no es válida/);
 await assert.rejects(()=>findAddress('18 de Julio 1360',{fetchImpl:async()=>{throw new Error('timeout');}}),/timeout/);
});
