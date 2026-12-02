import {describe,test,before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';

describe('carga y limpieza acotada de pedidos ficticios',()=>{
 let db,load,cleanup;
 const product='19112026-0000-4000-8000-000000000001';
 const reserved='19112026-0000-4000-8000-000000000303';
 const customer='19112026-0000-4000-8000-000000000101';
 const scalar=async(sql,args)=>Object.values((await db.query(sql,args)).rows[0])[0];
 async function reject(fn,pattern){
  await db.exec('savepoint invalid');try{await assert.rejects(fn,pattern);}finally{await db.exec('rollback to savepoint invalid;release savepoint invalid');}
 }
 before(async()=>{
  db=await database();
  const read=async name=>(await readFile(new URL('../supabase/manual/'+name,import.meta.url),'utf8')).replace(/^begin;\r?\n/m,'').replace(/\r?\ncommit;\s*$/,'');
  load=(await read('load-demo-orders.sql')).replace(/demo_courier_email text := '[^']*';/,"demo_courier_email text := 'reparto@example.com';");
  cleanup=await read('cleanup-demo-orders.sql');
 });
 after(async()=>{await db.close();});
 beforeEach(async()=>{
  await db.exec('begin;reset role');
  await db.query("update public.staff_profiles set name='Repartidor de prueba' where id=$1",[ids.reparto]);
  await db.exec("insert into public.commercial_customers(name,phone) values('Cliente real a conservar','+59899123456'); insert into public.commercial_products(sku,name) values('REAL','Producto real a conservar');");
 });
 afterEach(async()=>{await db.exec('rollback;reset role');});
 test('carga 3 clientes y 4 pedidos con stock coherente, sin crear usuarios',async()=>{
  await db.exec(load);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),4);
  assert.equal(Number(await scalar('select count(*) from public.commercial_customers')),4);
  assert.equal(Number(await scalar('select count(*) from auth.users')),3);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts where product_id=$1',[product]),10);
  assert.equal(Number(await scalar('select sum(delta) from public.commercial_stock_movements where product_id=$1',[product])),10);
  assert.equal(Number(await scalar("select count(*) from public.commercial_orders where delivery_status='available'")),2);
  assert.equal(Number(await scalar("select count(*) from public.commercial_orders where delivery_status='reserved'")),1);
  assert.equal(Number(await scalar("select count(*) from public.commercial_orders where delivery_status='delivered' and payment_status='pending'")),1);
  assert.equal(await scalar('select active from public.commercial_products where id=$1',[product]),false);
 });
 test('repetir la carga no duplica registros ni restaura lo operado',async()=>{
  await db.exec(load);await actor(db,'admin');
  await db.query("select public.operate_commercial_delivery($1,$2,2,'deliver')",[randomUUID(),reserved]);
  await db.exec('reset role');await db.exec(load);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts where product_id=$1',[product]),7);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),4);
 });
 test('limpieza retira entregas y movimientos de prueba, conservando datos ajenos y usuarios',async()=>{
  await db.exec(load);await actor(db,'admin');
  await db.query("select public.operate_commercial_delivery($1,$2,2,'deliver')",[randomUUID(),reserved]);
  await db.exec('reset role');await db.exec(cleanup);await db.exec(cleanup);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),0);
  assert.equal(Number(await scalar('select count(*) from public.commercial_order_events')),0);
  assert.equal(Number(await scalar('select count(*) from public.commercial_stock_movements')),0);
  assert.equal(Number(await scalar('select count(*) from public.commercial_stock_accounts')),0);
  assert.equal(Number(await scalar('select count(*) from public.commercial_products')),1);
  assert.equal(Number(await scalar('select count(*) from public.commercial_customers')),1);
  assert.equal(Number(await scalar('select count(*) from auth.users')),3);
  assert.equal(await scalar('select sku from public.commercial_products'),'REAL');
 });
 test('bloquea la limpieza si otro pedido usa un cliente de la muestra',async()=>{
  await db.exec(load);
  await db.query("insert into public.commercial_orders(idempotency_key,source,source_event_id,customer_id) values('real-order','whatsapp','real-event',$1)",[customer]);
  await reject(()=>db.exec(cleanup),/relaciones entre la muestra y otros datos/);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),5);
 });
 test('conserva un pedido, stock e historial ajenos a la muestra',async()=>{
  const realProduct=await scalar("select id from public.commercial_products where sku='REAL'");
  const realCustomer=await scalar("select id from public.commercial_customers where phone='+59899123456'");
  const realAddress=await scalar("insert into public.commercial_addresses(customer_id,address_text) values($1,'Direccion ajena a la muestra') returning id",[realCustomer]);
  const realOrder=await scalar("insert into public.commercial_orders(idempotency_key,source,source_event_id,customer_id,address_id) values('unrelated-order','whatsapp','unrelated-event',$1,$2) returning id",[realCustomer,realAddress]);
  await db.query("insert into public.commercial_order_items(order_id,product_id,product_name,quantity) values($1,$2,'Producto ajeno',1)",[realOrder,realProduct]);
  await db.query('insert into public.commercial_stock_accounts(courier_id,product_id,balance) values($1,$2,7)',[ids.cobranzas,realProduct]);
  await db.query("insert into public.commercial_stock_movements(request_key,request_hash,courier_id,product_id,kind,quantity,delta,balance_before,balance_after,actor_id) values($1,'unrelated',$2,$3,'entry',7,7,0,7,$4)",[randomUUID(),ids.cobranzas,realProduct,ids.admin]);
  await db.exec(load);await db.exec(cleanup);
  assert.equal(await scalar('select id from public.commercial_orders'),realOrder);
  assert.equal(Number(await scalar('select count(*) from public.commercial_order_items')),1);
  assert.equal(Number(await scalar('select count(*) from public.commercial_stock_movements')),1);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),7);
  assert.equal(await scalar('select address_text from public.commercial_addresses'),'Direccion ajena a la muestra');
 });
 test('no elimina ni sobrescribe IDs cuyas marcas se perdieron',async()=>{
  await db.exec(load);await db.query("update public.commercial_products set sku='CAMBIADO' where id=$1",[product]);
  await reject(()=>db.exec(cleanup),/perdio sus marcas/);
  await reject(()=>db.exec(load),/IDs de prueba ocupados/);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),4);
 });
 test('exige una cuenta de prueba y conserva su stock previo en otro producto',async()=>{
  await db.query("update public.staff_profiles set name='Repartidor real' where id=$1",[ids.reparto]);
  await reject(()=>db.exec(load),/cuenta activa solo de Reparto/);
  await db.query("update public.staff_profiles set name='Repartidor de prueba' where id=$1",[ids.reparto]);
  await db.query("insert into public.commercial_stock_accounts(courier_id,product_id,balance) select $1,id,5 from public.commercial_products where sku='REAL'",[ids.reparto]);
  await db.exec(load);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),4);
  assert.equal(await scalar("select balance from public.commercial_stock_accounts a join public.commercial_products p on p.id=a.product_id where p.sku='REAL'"),5);
  await db.exec(cleanup);
  assert.equal(await scalar('select balance from public.commercial_stock_accounts'),5);
  assert.equal(Number(await scalar('select count(*) from public.commercial_orders')),0);
 });
});
