import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {customerOrderState} from '../src/lib/commercial/customer-state.mjs';

test('estados de cliente: entrega pendiente, deuda, al día y consulta fallida',()=>{
 assert.deepEqual(customerOrderState({pending_delivery_count:'1',pending_count:'1'}),{key:'ordered',label:'Pedido',canOrder:false});
 assert.equal(customerOrderState({pending_delivery_count:'0',pending_count:'1'}).label,'Entregado');
 assert.equal(customerOrderState({pending_delivery_count:'0',pending_count:'0'}).canOrder,true);
 assert.equal(customerOrderState(null).canOrder,false);
 assert.equal(customerOrderState({pending_delivery_count:'1',pending_count:'0'}).canOrder,false);
});

test('un pedido abierto por cliente, con varios productos, reintentos y vendedores distintos',async()=>{
 const db=await database({through:'202612180001_customer_order_state.sql'});
 try{
  await actor(db,'admin');
  const products=[];
  for(const [sku,name,grams] of [['F','Fetas',300],['H','Horma',3600]])products.push((await db.query('select save_commercial_product(null,null,$1) id',[{sku,name,nominal_weight_grams:grams,price_per_kg:'1000'}])).rows[0].id);
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Cliente',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  const items=products.map(id=>({product_id:id,version:1,quantity:1})),key=randomUUID();
  const buy=(request=key)=>db.query('select register_seller_purchase($1,$2,$3) r',[request,customer,items]);
  await actor(db,'reparto');const first=await buy();
  assert.deepEqual(await buy(),first);
  await assert.rejects(()=>buy(randomUUID()),e=>e.message==='Customer has an open order');
  await actor(db,'admin');await assert.rejects(()=>buy(randomUUID()),e=>e.message==='Customer has an open order');
  await assert.rejects(()=>db.query('select register_seller_sale($1,$2,$3,1,1,null)',[randomUUID(),customer,products[0]]),e=>e.code==='42501');
  const sale=(await db.query('select id from seller_sales where purchase_id=$1 limit 1',[key])).rows[0].id;
  await db.query('select confirm_seller_sale_payment($1,$2)',[sale,'Banco']);
  await assert.rejects(()=>buy(randomUUID()),e=>e.message==='Customer has an open order');
  for(const product of products)await db.query('select record_commercial_stock($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),ids.reparto,product,'entry',10,null,null]);
  await db.query('select deliver_seller_sale($1)',[sale]);
  const balance=(await db.query('select * from customer_sale_balances($1)',[[customer]])).rows[0];
  assert.equal(customerOrderState(balance).label,'Al día');
  await actor(db,'reparto');
  const secondKey=randomUUID();await buy(secondKey);
  const count=(await db.query('select count(*)::int n from seller_sales where customer_id=$1',[customer])).rows[0].n;
  assert.equal(count,4);
  const secondSale=(await db.query('select id from seller_sales where purchase_id=$1 limit 1',[secondKey])).rows[0].id;
  await db.query('select deliver_seller_sale($1)',[secondSale]);
  const delivered=(await db.query('select * from customer_sale_balances($1)',[[customer]])).rows[0];
  assert.equal(customerOrderState(delivered).label,'Entregado');
  await assert.rejects(()=>buy(randomUUID()),e=>e.message==='Customer has an open order');
 }finally{await db.close();}
});
