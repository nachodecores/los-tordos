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
 const supabase={rpc:async(name)=>{assert.equal(name,'seller_inventory');return {data:[{product_id:'one',product_name:'Fetas',balance:2},{product_id:'two',product_name:'Horma',balance:0}]};},from(table){assert.equal(table,'seller_sales');return {
  select(){return this;},eq(...args){filters.push(args);return this;},not(...args){filters.push(args);return this;},order(){return this;},
  async range(start,end){ranges.push([start,end]);return {data:Array.from({length:start===0?500:1},()=>({total_amount:'0.10',payment_status:'pending'}))};}
 };}};
 const data=await sellerDashboardData(supabase,'mine');
 assert.equal(data.total,'50.10');assert.equal(data.sales.length,501);
 assert.deepEqual(data.stock,[{product_id:'one',product_name:'Fetas',balance:2},{product_id:'two',product_name:'Horma',balance:0}]);
 assert.deepEqual(ranges,[[0,499],[500,999]]);
 assert.ok(filters.some(filter=>filter.join(':')==='seller_id:mine'));
 assert.ok(!filters.some(filter=>filter[0]==='payment_status'));
 assert.ok(filters.some(filter=>filter.join(':')==='delivered_at:is:'));
});
test('si falla una consulta no presenta un saldo cero falso',async()=>{
 const error={message:'unavailable'};
 assert.deepEqual(await sellerDashboardData({rpc:async()=>({error})},'mine'),{error});
});
test('muestra compras cobradas sin sumarlas al saldo pendiente y agrupa sus productos',async()=>{
 const rows=[
  {id:'a',purchase_id:'paid',payment_status:'paid',total_amount:'100.00',package_count:1,product_name:'Fetas',delivered_at:'2026-12-14T12:00:00Z'},
  {id:'b',purchase_id:'paid',payment_status:'paid',total_amount:'200.00',package_count:2,product_name:'Horma',delivered_at:'2026-12-14T12:00:00Z'},
  {id:'c',payment_status:'pending',total_amount:'90.00',package_count:1,product_name:'Fetas',delivered_at:'2026-12-15T12:00:00Z'},
 ];
 const query={select(){return this;},eq(){return this;},not(){return this;},order(){return this;},range:async()=>({data:rows})};
 const data=await sellerDashboardData({rpc:async()=>({data:[]}),from:()=>query},'mine');
 assert.equal(data.total,'90.00');assert.equal(data.sales.length,1);
 assert.equal(data.deliveredSales.length,2);
 assert.equal(data.deliveredSales[0].id,'c');
 assert.equal(data.deliveredSales[1].total_amount,'300.00');
 assert.equal(data.deliveredSales[1].payment_status,'paid');
});
