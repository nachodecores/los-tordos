import test from 'node:test';
import assert from 'node:assert/strict';
import {orderMarkers,loadOrderMap} from '../src/lib/deliveries/map.mjs';
const order={id:'one',number:'1',delivery_status:'available',recipient_name:'Cliente',delivery_address_text:'Direccion acordada',latitude:'-34.9',longitude:'-56.1'};
test('mapa usa datos guardados del pedido y excluye entregados',()=>{
 const result=orderMarkers([order,{...order,id:'done',delivery_status:'delivered'}]);
 assert.equal(result.count,1);assert.equal(result.markers.length,1);
 assert.deepEqual(result.markers[0].point,[-56.1,-34.9]);
 assert.equal(result.markers[0].entries[0].address,'Direccion acordada');
 assert.equal(result.markers[0].entries[0].href,'/admin/orders/one');
});
test('dos pedidos en el mismo domicilio son accesibles sin mover sus puntos',()=>{
 const result=orderMarkers([order,{...order,id:'two',number:'2',delivery_status:'reserved',courier_name:'Repartidor'}]);
 assert.equal(result.count,2);assert.equal(result.markers.length,1);
 assert.equal(result.markers[0].entries.length,2);assert.equal(result.markers[0].color,'#6c1e73');
 assert.deepEqual(result.markers[0].point,[-56.1,-34.9]);
 assert.match(result.markers[0].entries[1].name,/Reservado · Repartidor/);
});
test('ubicaciones invalidas quedan pendientes sin dibujar puntos inventados',()=>{
 const result=orderMarkers([{...order,latitude:null},{...order,id:'bad',longitude:'NaN'}]);
 assert.equal(result.markers.length,0);assert.equal(result.pending.length,2);
});
test('carga ambos estados por RPC y recorre paginas sin leer clientes',async()=>{
 const calls=[];
 const supabase={rpc:async(name,args)=>{
  calls.push({name,args});
  if(args.p_filter==='reserved')return {data:[]};
  const page=args.p_page;
  return {data:Array.from({length:page===1?25:1},(_,i)=>({...order,id:'p'+page+'-'+i,total_count:'26'}))};
 }};
 const result=await loadOrderMap(supabase);
 assert.equal(result.orders.length,26);assert.equal(result.truncated,false);
 assert.ok(calls.every(call=>call.name==='commercial_delivery_orders'));
 assert.ok(calls.some(call=>call.args.p_page===2));
 assert.ok(calls.every(call=>['available','reserved'].includes(call.args.p_filter)));
});
test('errores de permisos o configuracion se muestran como error, no como mapa vacio',async()=>{
 const error={code:'42501'};
 const result=await loadOrderMap({rpc:async()=>({error})});
 assert.equal(result.error,error);assert.deepEqual(result.orders,[]);
});
test('limite de carga se informa y los duplicados entre paginas no se repiten',async()=>{
 const result=await loadOrderMap({rpc:async(_name,args)=>({data:Array.from({length:25},(_,i)=>({...order,id:args.p_filter+'-'+i,total_count:1000}))})});
 assert.equal(result.truncated,true);assert.equal(result.orders.length,50);
});
