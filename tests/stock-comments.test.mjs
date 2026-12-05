import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDairyStockData} from '../src/lib/production/stock-data.mjs';

test('stock muestra comentario real nullable y conserva motivo del libro',async()=>{
 const original=[{id:'1',source_type:'production',source_id:'batch',leg:'entry',reason:'Elaboración'},{id:'2',source_type:'manual',reason:'Compra a terceros'},{id:'3',source_type:'production',source_id:'batch',leg:'reversal',reason:'Reversión por corrección o eliminación'}];
 let comment=null,queries=0;
 const client={rpc:async()=>({data:{movements:original,provolone:'67'},error:null}),from:table=>{
  assert.equal(table,'production_batches');return {select:columns=>{assert.equal(columns,'id,comment');return {in:async(key,ids)=>{assert.equal(key,'id');assert.deepEqual(ids,['batch']);queries++;return {data:[{id:'batch',comment}],error:null};}};}};
 }};
 let result=await loadDairyStockData(client);
 assert.equal(result.data.movements[0].comment,null);assert.equal(result.data.movements[0].reason,'Elaboración');
 assert.equal(result.data.movements[1].comment,'Compra a terceros');assert.equal(result.data.movements[2].comment,'Reversión por corrección o eliminación');
 assert.equal(result.data.provolone,'67');assert.equal(queries,1);assert.equal(original[0].comment,undefined);
 comment='Observación de Lucas';result=await loadDairyStockData(client);assert.equal(result.data.movements[0].comment,comment);
});

test('no inventa comentarios si falla su consulta',async()=>{
 const error={code:'42501'};
 const client={rpc:async()=>({data:{movements:[{source_type:'production',source_id:'batch',reason:'Elaboración'}]}}),from:()=>({select:()=>({in:async()=>({data:null,error})})})};
 assert.deepEqual(await loadDairyStockData(client),{data:null,error});
});
