import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pendingSaleTotal,sellerDashboardData} from '../src/lib/commercial/seller-dashboard.mjs';

test('suma importes exactos, incluso centésimos y saldos vacíos',()=>{
 assert.equal(pendingSaleTotal([]),'0.00');
 assert.equal(pendingSaleTotal([{total_amount:'100.10'},{total_amount:'0.20'}]),'100.30');
 assert.throws(()=>pendingSaleTotal([{total_amount:null}]));
});
test('filtra vendedor, cobro y entrega; pagina sin truncar el total',async()=>{
 const filters=[],ranges=[];
 const supabase={rpc:async(name)=>{assert.equal(name,'seller_inventory');return {data:[{product_id:'one',product_name:'Discos',balance:2},{product_id:'two',product_name:'Horma',balance:0}]};},from(table){assert.equal(table,'seller_sales');return {
  select(){return this;},eq(...args){filters.push(args);return this;},not(...args){filters.push(args);return this;},order(){return this;},
  async range(start,end){ranges.push([start,end]);return {data:Array.from({length:start===0?500:1},()=>({total_amount:'0.10'}))};}
 };}};
 const data=await sellerDashboardData(supabase,'mine');
 assert.equal(data.total,'50.10');assert.equal(data.sales.length,501);
 assert.deepEqual(data.stock,[{product_id:'one',product_name:'Discos',balance:2},{product_id:'two',product_name:'Horma',balance:0}]);
 assert.deepEqual(ranges,[[0,499],[500,999]]);
 assert.ok(filters.some(filter=>filter.join(':')==='seller_id:mine'));
 assert.ok(filters.some(filter=>filter.join(':')==='payment_status:pending'));
 assert.ok(filters.some(filter=>filter.join(':')==='delivered_at:is:'));
});
test('si falla una consulta no presenta un saldo cero falso',async()=>{
 const error={message:'unavailable'};
 assert.deepEqual(await sellerDashboardData({rpc:async()=>({error})},'mine'),{error});
});
