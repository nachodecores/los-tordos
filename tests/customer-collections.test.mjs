import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';
test('saldo compartido e historial; solo cobranzas/admin confirman pago completo una vez',async()=>{
 const db=await database({through:'202612020006_customer_collections.sql'});
 try{
  await actor(db,'admin');
  const product=(await db.query('select save_commercial_product(null,null,$1) id',[{sku:'P450',name:'Provo',nominal_weight_grams:450,price_per_kg:'1000'}])).rows[0].id;
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Cliente',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  const sale=(await db.query('select register_seller_sale(gen_random_uuid(),$1,$2,1,2,null) id',[customer,product])).rows[0].id;
  await actor(db,'reparto');
  const second=(await db.query('select register_seller_sale(gen_random_uuid(),$1,$2,1,1,null) id',[customer,product])).rows[0].id;
  const balance=async()=>(await db.query('select * from customer_sale_balances($1)',[[customer]])).rows[0];
  assert.equal((await balance()).pending_amount,'1350.00');
  assert.equal((await db.query('select customer_sale_history($1) h',[customer])).rows[0].h.length,2);
  await assert.rejects(()=>db.query('select confirm_seller_sale_payment($1,$2)',[sale,'Banco 123']),e=>e.code==='42501');
  await assert.rejects(()=>db.query('select delete_seller_customer($1,1)',[customer]),e=>e.code==='23514');
  await actor(db,'cobranzas');
  assert.equal((await db.query('select * from commercial_customers')).rows.length,1);
  await assert.rejects(()=>db.query('select save_seller_customer(null,null,null,$1)',[{}]),e=>e.code==='42501');
  await assert.rejects(()=>db.query('select confirm_seller_sale_payment($1,$2)',[sale,'']),e=>e.code==='22023');
  await db.query('select confirm_seller_sale_payment($1,$2)',[sale,'Banco 123']);
  assert.equal((await balance()).pending_amount,'450.00');
  await db.query('select confirm_seller_sale_payment($1,$2)',[sale,'Otro intento']);
  await db.query('select confirm_seller_sale_payment($1,$2)',[second,'Banco 124']);
  assert.equal((await balance()).pending_amount,'0');assert.equal((await balance()).pending_count,0);
  const history=(await db.query('select customer_sale_history($1) h',[customer])).rows[0].h;
  assert.equal(history.length,2);assert.ok(history.every(s=>s.payment_status==='paid'&&s.paid_at));
  assert.equal(history.find(s=>s.id===sale).payment_reference,'Banco 123');
  await actor(db,'admin');
  assert.equal((await db.query("select * from access_audit where action='seller_sale.payment_confirmed'")).rows.length,2);
  assert.equal((await db.query('select paid_by from seller_sales where id=$1',[sale])).rows[0].paid_by,ids.cobranzas);
  assert.equal((await db.query('select * from commercial_stock_movements')).rows.length,0);
 }finally{await db.close();}
});
