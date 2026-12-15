import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';

test('compra multiproducto atómica, idempotente y con cobro y entrega agrupados',async()=>{
 const db=await database({through:'202612020007_seller_deliveries.sql'});
 try{
  await db.exec(await readFile(new URL('../supabase/migrations/202612150002_multi_product_purchases.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612150003_purchase_payment_method.sql',import.meta.url),'utf8'));
  await actor(db,'admin');
  const products=[];
  for(const [sku,name,grams] of [['A','Fetas',300],['B','Horma',3600]]){
   products.push((await db.query('select save_commercial_product(null,null,$1) id',[{sku,name,nominal_weight_grams:grams,price_per_kg:'1000'}])).rows[0].id);
  }
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Cliente',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  const items=products.map((id,index)=>({product_id:id,version:1,quantity:index===0?2:1}));
  const key=randomUUID(),sql='select register_seller_purchase($1,$2,$3) result';
  await actor(db,'reparto');
  const result=(await db.query(sql,[key,customer,items])).rows[0].result;
  assert.equal(result.total_amount,'4200.00');
  assert.equal(result.payment_method,'transfer');
  await assert.rejects(()=>db.query('select register_seller_purchase($1,$2,$3,$4)',[randomUUID(),customer,items,'mercadopago']),/Mercado Pago not configured/);
  await assert.rejects(()=>db.query('select register_seller_purchase($1,$2,$3,$4)',[randomUUID(),customer,items,'other']),/Invalid payment method/);
  assert.equal((await db.query(sql,[key,customer,[...items].reverse()])).rows[0].result.id,key);
  assert.equal((await db.query('select count(*)::int n from seller_sales')).rows[0].n,2);
  assert.deepEqual((await db.query('select total_kg from seller_sales order by reference_weight_grams')).rows.map(row=>row.total_kg),['0.600','3.600']);
  await assert.rejects(()=>db.query(sql,[key,customer,[{...items[0],quantity:3},items[1]]]),e=>e.code==='22023');
  await assert.rejects(()=>db.query(sql,[randomUUID(),customer,[items[0],items[0]]]),e=>e.code==='22023');
  await assert.rejects(()=>db.query(sql,[randomUUID(),customer,[items[0],{...items[1],version:999}]]),e=>e.code==='40001');
  assert.equal((await db.query('select count(*)::int n from seller_sales')).rows[0].n,2);
  const history=(await db.query('select customer_sale_history($1) h',[customer])).rows[0].h;
  assert.equal(history.length,1);assert.equal(history[0].items.length,2);assert.equal(history[0].total_amount,'4200.00');
  assert.equal((await db.query('select * from customer_sale_balances($1)',[[customer]])).rows[0].pending_count,1);
  await assert.rejects(()=>db.query('select confirm_seller_sale_payment($1,$2)',[history[0].id,'Banco']),e=>e.code==='42501');
  // Sin stock no debe entregar parcialmente ninguno de los productos.
  await assert.rejects(()=>db.query('select deliver_seller_sale($1)',[history[0].id]),e=>e.code==='23514');
  await actor(db,'admin');
  await assert.rejects(()=>db.query('select * from seller_purchases'),e=>e.code==='42501');
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from seller_purchases')).rows[0].n,1);
  await actor(db,'admin');
  for(const id of products)await db.query('select record_commercial_stock($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),ids.reparto,id,'entry',10,null,null]);
  await actor(db,'reparto');
  await db.query('select deliver_seller_sale($1)',[history[0].id]);
  await db.query('select deliver_seller_sale($1)',[history[0].id]);
  await actor(db,'admin');
  assert.equal((await db.query("select count(*)::int n from commercial_stock_movements where kind='delivery'")).rows[0].n,2);
  assert.deepEqual((await db.query('select balance from commercial_stock_accounts order by balance')).rows.map(row=>row.balance),[8,9]);
  await actor(db,'cobranzas');
  await db.query('select confirm_seller_sale_payment($1,$2)',[history[0].id,'Banco']);
  const paid=(await db.query('select customer_sale_history($1) h',[customer])).rows[0].h;
  assert.equal(paid.length,1);assert.equal(paid[0].payment_status,'paid');
  await assert.rejects(()=>db.query(sql,[randomUUID(),customer,items]),e=>e.code==='42501');
  await db.exec('reset role');
  await db.query("update commercial_products set name='Discos' where id=$1",[products[0]]);
  await db.query("update seller_sales set product_name='Discos' where product_id=$1",[products[0]]);
  const before=(await db.query('select id,package_count,total_amount,total_kg,payment_status,delivered_at from seller_sales order by id')).rows;
  await db.exec(await readFile(new URL('../supabase/migrations/202612150004_rename_discos_fetas.sql',import.meta.url),'utf8'));
  assert.deepEqual((await db.query('select id,package_count,total_amount,total_kg,payment_status,delivered_at from seller_sales order by id')).rows,before);
  assert.equal((await db.query('select name from commercial_products where id=$1',[products[0]])).rows[0].name,'Fetas');
  assert.equal((await db.query('select product_name from seller_sales where product_id=$1',[products[0]])).rows[0].product_name,'Fetas');
 }finally{await db.close();}
});
