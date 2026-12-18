import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDairyStockData} from '../src/lib/production/stock-data.mjs';
import {nextProductionDate} from '../src/lib/production/defaults.mjs';

test('consulta resumida inicia saldo y salmuera en paralelo sin cargar movimientos',async()=>{
 let resolveStock,brineStarted=false;
 const client={rpc(name,args){assert.equal(name,'get_dairy_stock_snapshot');assert.equal(args.p_history,false);return new Promise(resolve=>{resolveStock=resolve;});},from(){return {select(){return this;},in(){return this;},async is(){brineStarted=true;return {data:[{id:'today',elaboration_date:nextProductionDate(null),provolone_count:22,parmesan_count:2}]};}};}};
 const pending=loadDairyStockData(client,null,false);
 assert.equal(brineStarted,true);
 resolveStock({data:{opening:{date:'2000-01-01'},movements:[],cutoff:[],provolone:'100',parmesan:'50',history_loaded:false}});
 const {data}=await pending;assert.deepEqual(data.brine,{provolone:'22',parmesan:'2'});assert.deepEqual(data.movements,[]);
});
test('separa elaboraciones de hoy y ayer solo si ya estan incluidas en el saldo',async()=>{
 const today=nextProductionDate(null),date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-1);const yesterday=date.toISOString().slice(0,10),batch={id:'new',elaboration_date:today,provolone_count:18,parmesan_count:4},old={id:'yesterday',elaboration_date:yesterday,provolone_count:10,parmesan_count:2};
 async function load(openingDate,cutoff=[]){
  const client={rpc:async()=>({data:{opening:{date:openingDate},movements:[],cutoff,provolone:'100',parmesan:'200'}}),from(){return {select(){return this;},in(column,dates){assert.equal(column,'elaboration_date');assert.equal(dates.length,6);assert.equal(dates[0],today);assert.equal(dates[1],yesterday);return this;},async is(column,value){assert.equal(column,'deleted_at');assert.equal(value,null);return {data:[batch,old]};}};}};
  return (await loadDairyStockData(client)).data;
 }
 const normal=await load('2000-01-01');
 assert.deepEqual(normal.brine,{provolone:'28',parmesan:'6'});assert.equal(normal.provolone,'100');
 assert.deepEqual((await load(today)).brine,{provolone:'0',parmesan:'0'});
 assert.deepEqual((await load(today,[{source_type:'production',source_id:'new',after_count:true}])).brine,{provolone:'18',parmesan:'4'});
});
test('parme permanece seis dias corridos y provo solo hoy y ayer',async()=>{
 const rows=Array.from({length:8},(_,age)=>{
  const date=new Date(nextProductionDate(null)+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-age);
  return {id:String(age),elaboration_date:date.toISOString().slice(0,10),provolone_count:18,parmesan_count:4};
 });
 let selectedDates;
 const client={rpc:async()=>({data:{opening:{date:'2000-01-01'},movements:[],cutoff:[],provolone:'200',parmesan:'100'}}),from(){return {select(){return this;},in(column,dates){selectedDates=dates;return this;},async is(){return {data:rows.filter(row=>selectedDates.includes(row.elaboration_date))};}};}};
 const {data}=await loadDairyStockData(client);
 assert.deepEqual(data.brine,{provolone:'36',parmesan:'24'});
 assert.equal(selectedDates.includes(rows[5].elaboration_date),true);
 assert.equal(selectedDates.includes(rows[6].elaboration_date),false);
 assert.equal(data.parmesan,'100');
});
