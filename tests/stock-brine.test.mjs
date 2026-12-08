import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDairyStockData} from '../src/lib/production/stock-data.mjs';
import {nextProductionDate} from '../src/lib/production/defaults.mjs';
test('separa elaboraciones de hoy solo si ya estan incluidas en el saldo',async()=>{
 const today=nextProductionDate(null),batch={id:'new',provolone_count:18,parmesan_count:4};
 async function load(openingDate,cutoff=[]){
  const client={rpc:async()=>({data:{opening:{date:openingDate},movements:[],cutoff,provolone:'100',parmesan:'200'}}),from(){return {select(){return this;},eq(column,date){assert.equal(column,'elaboration_date');assert.equal(date,today);return this;},async is(column,value){assert.equal(column,'deleted_at');assert.equal(value,null);return {data:[batch]};}};}};
  return (await loadDairyStockData(client)).data;
 }
 const normal=await load('2000-01-01');
 assert.deepEqual(normal.brine,{provolone:'18',parmesan:'4'});assert.equal(normal.provolone,'100');
 assert.deepEqual((await load(today)).brine,{provolone:'0',parmesan:'0'});
 assert.deepEqual((await load(today,[{source_type:'production',source_id:'new',after_count:true}])).brine,normal.brine);
});
