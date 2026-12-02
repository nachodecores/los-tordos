import {describe,test,before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {deliveryData} from '../src/lib/deliveries/validation.mjs';

test('operaciones de reparto validan version, destinatario y motivo',()=>{
 const form=new FormData();
 for(const [key,value] of Object.entries({request_key:randomUUID(),order_id:randomUUID(),version:'1',operation:'reserve'}))form.set(key,value);
 assert.equal(deliveryData(form).p_action,'reserve');
 form.set('operation','fail');assert.throws(()=>deliveryData(form));
 form.set('reason','Cliente ausente');assert.equal(deliveryData(form).p_reason,'Cliente ausente');
 form.set('operation','reassign');assert.throws(()=>deliveryData(form));
 form.set('courier_id',ids.reparto);assert.equal(deliveryData(form).p_courier_id,ids.reparto);
 form.set('version','0');assert.throws(()=>deliveryData(form));
});

describe('reservas y entregas en PostgreSQL aislado',()=>{
 let db,product,customer,address,order;
 const scalar=async(sql,args)=>Object.values((await db.query(sql,args)).rows[0])[0];
 const run=(action,{id=order,version=1,key=randomUUID(),courier=null,reason=null}={})=>scalar('select public.operate_commercial_delivery($1,$2,$3,$4,$5,$6)',[key,id,version,action,courier,reason]);
 async function reject(fn,pattern){
  await db.exec('savepoint invalid');try{await assert.rejects(fn,pattern);}finally{await db.exec('rollback to savepoint invalid;release savepoint invalid');}
 }
 async function createOrder(quantity=2){
  const id=randomUUID();
  await db.query(`insert into public.commercial_orders(id,idempotency_key,source,source_event_id,customer_id,address_id,status,delivery_status,
   recipient_name,recipient_phone,delivery_address_text,latitude,longitude,coverage_status,coverage_checked_at,confirmed_at)
   values($1::uuid,$1::text,'whatsapp',$1::text,$2,$3,'confirmed','available','Cliente ficticio','+59899123456','Direccion ficticia',-34.9,-56.1,'covered',now(),now())`,[id,customer,address]);
  await db.query(`insert into public.commercial_order_items(order_id,product_id,product_name,quantity,unit_price,nominal_weight_grams)
   values($1,$2,'Producto ficticio',$3,10,400)`,[id,product,quantity]);
  return id;
 }
 async function state(id=order){
  await db.exec('reset role');
  return (await db.query('select delivery_status,payment_status,assigned_to,reserved_at,delivered_at,version from public.commercial_orders where id=$1',[id])).rows[0];
 }
 before(async()=>{db=await database();});
 after(async()=>{await db.close();});
 beforeEach(async()=>{
  await db.exec('begin;reset role');
  product=await scalar("insert into public.commercial_products(sku,name) values('DELIVERY-TEST','Producto ficticio') returning id");
  customer=await scalar("insert into public.commercial_customers(name,phone) values('Cliente ficticio','+59899123456') returning id");
  address=await scalar("insert into public.commercial_addresses(customer_id,address_text) values($1,'Direccion ficticia') returning id",[customer]);
  order=await createOrder();
  await actor(db,'admin');
  await scalar('select public.record_commercial_stock($1,$2,$3,\'entry\',5,null,null)',[randomUUID(),ids.reparto,product]);
  await actor(db,'reparto');
 });
 afterEach(async()=>{await db.exec('rollback;reset role');});

 test('reserva conserva stock fisico y compromete paquetes frente a otros pedidos',async()=>{
  await run('reserve');
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),5);
  await db.exec('reset role');const second=await createOrder(4);await actor(db,'reparto');
  await reject(()=>run('reserve',{id:second}),/Insufficient available stock/);
  assert.equal((await state(second)).delivery_status,'available');
 });
 test('version anterior y segundo intento de reserva no pisan al responsable',async()=>{
  await run('reserve');
  await reject(()=>run('reserve'),/Record changed/);
  await reject(()=>run('reserve',{version:2}),/Order not available/);
  assert.equal((await state()).assigned_to,ids.reparto);
 });
 test('entrega descuenta una sola vez, genera pendiente de pago e historial',async()=>{
  await run('reserve');const key=randomUUID();
  await run('deliver',{version:2,key});await run('deliver',{version:2,key});
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),3);
  const delivered=await state();assert.equal(delivered.delivery_status,'delivered');assert.equal(delivered.payment_status,'pending');assert.ok(delivered.delivered_at);
  assert.equal(Number(await scalar("select count(*) from public.commercial_stock_movements where kind='delivery'")),1);
  assert.equal(Number(await scalar("select count(*) from public.commercial_order_events where event_type='delivery.deliver'")),1);
  await actor(db,'reparto');await reject(()=>run('deliver',{version:3}),/Reserved order required/);
 });
 test('un fallo conserva reserva, fecha y stock; exige motivo',async()=>{
  await run('reserve');const reserved=await state();await actor(db,'reparto');
  await reject(()=>run('fail',{version:2}),/Invalid operation/);
  await run('fail',{version:2,reason:'Cliente ausente'});
  const failed=await state();assert.equal(failed.assigned_to,ids.reparto);assert.equal(failed.delivery_status,'reserved');assert.equal(+failed.reserved_at,+reserved.reserved_at);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),5);
 });
 test('correccion de stock no puede consumir lo comprometido',async()=>{
  await run('reserve');await actor(db,'admin');
  await reject(()=>scalar("select public.record_commercial_stock($1,$2,$3,'correction',1,1,'Conteo')",[randomUUID(),ids.reparto,product]),/Stock committed to reservations/);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),5);
 });
 test('solo administracion libera reservas y conserva la primera fecha',async()=>{
  await run('reserve');const reserved=await state();await actor(db,'reparto');
  await reject(()=>run('release',{version:2,reason:'Cambio de reparto'}),/Forbidden/);
  await actor(db,'admin');await run('release',{version:2,reason:'Cambio de reparto'});
  const released=await state();assert.equal(released.assigned_to,null);assert.equal(released.delivery_status,'available');
  await actor(db,'reparto');await run('reserve',{version:3});assert.equal(+(await state()).reserved_at,+reserved.reserved_at);
 });
 test('reasignacion valida stock del nuevo repartidor y revierte por completo si falta',async()=>{
  await run('reserve');await db.exec('reset role');await db.query("update public.staff_profiles set roles=array['reparto'] where id=$1",[ids.cobranzas]);await actor(db,'admin');
  await reject(()=>run('reassign',{version:2,courier:ids.cobranzas,reason:'Cambio'}),/Insufficient available stock/);
  assert.equal((await state()).assigned_to,ids.reparto);await actor(db,'admin');
  await scalar("select public.record_commercial_stock($1,$2,$3,'entry',3,null,null)",[randomUUID(),ids.cobranzas,product]);
  await run('reassign',{version:2,courier:ids.cobranzas,reason:'Cambio'});
  assert.equal((await state()).assigned_to,ids.cobranzas);
 });
 test('lecturas restringen contacto antes de reservar y ocultan precios a reparto',async()=>{
  let result=(await db.query('select * from public.commercial_delivery_orders($1)',[order])).rows[0];
  assert.equal(result.recipient_phone,null);assert.equal(result.total_text,null);assert.equal(result.items[0].quantity,2);
  await run('reserve');result=(await db.query('select * from public.commercial_delivery_orders($1)',[order])).rows[0];assert.equal(result.recipient_phone,'+59899123456');
  await actor(db,'admin');assert.equal((await db.query('select * from public.commercial_delivery_orders($1)',[order])).rows[0].total_text,'20.00');
  await actor(db,'cobranzas');await reject(()=>db.query('select * from public.commercial_delivery_orders()'),/Forbidden/);
 });
 test('otro repartidor no ve ni entrega ni consulta historial de una reserva ajena',async()=>{
  await run('reserve');await db.exec('reset role');await db.query("update public.staff_profiles set roles=array['reparto'] where id=$1",[ids.cobranzas]);await actor(db,'cobranzas');
  assert.equal((await db.query('select * from public.commercial_delivery_orders($1)',[order])).rows.length,0);
  await reject(()=>run('deliver',{version:2}),/Forbidden/);
  await reject(()=>db.query('select * from public.commercial_delivery_history($1)',[order]),/Forbidden/);
 });
 test('anonimo no ejecuta operaciones; reparto no escribe tablas ni modifica precios',async()=>{
  await reject(()=>db.query("update public.commercial_orders set delivery_status='delivered' where id=$1",[order]),/permission denied/);
  await reject(()=>db.query('delete from public.commercial_stock_movements'),/permission denied/);
  await db.exec('reset role;set role anon');await reject(()=>run('reserve'),/permission denied/);
 });
 test('reusar una clave para otra accion se rechaza y no afecta la reserva',async()=>{
  const key=randomUUID();await run('reserve',{key});await reject(()=>run('deliver',{key,version:2}),/Request key already used/);
  assert.equal((await state()).delivery_status,'reserved');
 });
});
