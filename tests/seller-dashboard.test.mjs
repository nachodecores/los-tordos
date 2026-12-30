import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pendingSaleTotal,sellerDashboardData} from '../src/lib/commercial/seller-dashboard.mjs';

test('suma importes exactos, incluso centésimos y saldos vacíos',()=>{
 assert.equal(pendingSaleTotal([]),'0.00');
 assert.equal(pendingSaleTotal([{total_amount:'100.10'},{total_amount:'0.20'}]),'100.30');
 assert.throws(()=>pendingSaleTotal([{total_amount:null}]));
});
test('filtra vendedor y pedidos sin cobrar; pagina sin truncar pedidos',async()=>{
 const filters=[],ranges=[];
 const supabase={rpc:async(name)=>{assert.equal(name,'seller_inventory');return {data:[{product_id:'one',product_name:'Fetas',balance:2},{product_id:'two',product_name:'Horma',balance:0}]};},from(table){assert.equal(table,'seller_sales');return {
  select(){return this;},eq(...args){filters.push(args);return this;},is(...args){filters.push(args);return this;},order(){return this;},
  async range(start,end){ranges.push([start,end]);return {data:Array.from({length:start===0?500:1},()=>({total_amount:'0.10',payment_status:'pending'}))};}
 };}};
 const data=await sellerDashboardData(supabase,'mine');
 assert.equal(data.orders.length,501);
 assert.deepEqual(data.stock,[{product_id:'one',product_name:'Fetas',balance:2},{product_id:'two',product_name:'Horma',balance:0}]);
 assert.deepEqual(ranges,[[0,499],[500,999]]);
 assert.ok(filters.some(filter=>filter.join(':')==='seller_id:mine'));
 assert.ok(filters.some(filter=>filter[0]==='payment_status'&&filter[1]==='pending'));
 assert.ok(!filters.some(filter=>filter[0]==='delivered_at'));
});
test('si falla una consulta no presenta un saldo cero falso',async()=>{
 const error={message:'unavailable'};
 assert.deepEqual(await sellerDashboardData({rpc:async()=>({error}),from:()=>({select(){return this;},eq(){return this;},is(){return this;},order(){return this;},range:async()=>({data:[]})})},'mine'),{error});
});
test('agrupa productos por pedido, incluye entregados sin cobrar y ordena por fecha',async()=>{
 const rows=[
  {id:'a',purchase_id:'delivery',payment_status:'pending',total_amount:'100.00',package_count:1,product_name:'Fetas',created_at:'2026-12-14T12:00:00Z',delivered_at:'2026-12-15T12:00:00Z'},
  {id:'b',purchase_id:'delivery',payment_status:'pending',total_amount:'200.00',package_count:2,product_name:'Horma',created_at:'2026-12-14T12:00:00Z',delivered_at:'2026-12-15T12:00:00Z'},
  {id:'c',payment_status:'pending',total_amount:'90.00',package_count:1,product_name:'Fetas',created_at:'2026-12-15T12:00:00Z'},
 ];
 const query={select(){return this;},eq(){return this;},is(){return this;},order(){return this;},range:async()=>({data:rows})};
 const data=await sellerDashboardData({rpc:async()=>({data:[]}),from:()=>query},'mine');
 assert.equal(data.orders.length,2);
 assert.equal(data.orders[0].id,'c');
 assert.equal(data.orders[1].total_amount,'300.00');
 assert.equal(data.orders[1].payment_status,'pending');
 assert.equal(data.orders[1].delivered_at,'2026-12-15T12:00:00Z');
 assert.equal(data.orders[1].package_count,3);
 assert.deepEqual(data.orders[1].items.map(item=>[item.product_name,item.package_count]),[['Fetas',1],['Horma',2]]);
});

test('inventario y pedidos empiezan sin esperar la respuesta del otro',async()=>{
 let releaseInventory;
 const inventory=new Promise(resolve=>{releaseInventory=resolve;});
 let ordersStarted=false;
 const query={select(){return this;},eq(){return this;},is(){return this;},order(){return this;},async range(){ordersStarted=true;return {data:[]};}};
 const result=sellerDashboardData({rpc:()=>inventory,from:()=>query},'mine');
 assert.equal(ordersStarted,true);
 releaseInventory({data:[]});
 assert.deepEqual(await result,{stock:[],orders:[]});
});
