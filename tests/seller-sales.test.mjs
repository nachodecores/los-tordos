import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';
test('ventas guardan vendedor, precios historicos y kilos editables sin duplicar ni afectar stock',async()=>{
 const db=await database({through:'202612020004_seller_sales.sql'});
 try{
  await actor(db,'admin');
  const productData={sku:'P450',name:'Provo',nominal_weight_grams:450,price_per_kg:'1000',active:true};
  const product=(await db.query('select save_commercial_product(null,null,$1) id',[productData])).rows[0].id;
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Cliente compartido',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  await actor(db,'reparto');
  assert.equal((await db.query('select * from seller_sale_products()')).rows[0].unit_price,'450.00');
  const key='20000000-0000-4000-8000-000000000001';
  const args=[key,customer,product,1,2,'0.925'];
  const sql='select register_seller_sale($1,$2,$3,$4,$5,$6) id';
  const id=(await db.query(sql,args)).rows[0].id;
  assert.equal((await db.query(sql,args)).rows[0].id,id);
  await assert.rejects(()=>db.query(sql,[key,customer,product,1,3,'0.925']),e=>e.code==='22023');
  await assert.rejects(()=>db.query(sql,[key,customer,product,1,2,null]),e=>e.code==='22023');
  const row=(await db.query('select * from seller_sales where id=$1',[id])).rows[0];
  assert.equal(row.seller_id,ids.reparto);assert.equal(row.total_amount,'900.00');assert.equal(row.total_kg,'0.925');assert.equal(row.payment_status,'pending');
  await assert.rejects(()=>db.query('update seller_sales set total_kg=1 where id=$1',[id]),e=>e.code==='42501');
  await actor(db,'admin');
  await db.query('select save_commercial_product($1,1,$2)',[product,{...productData,price_per_kg:'1100'}]);
  assert.equal((await db.query('select package_price from seller_sales where id=$1',[id])).rows[0].package_price,'450.00');
  await assert.rejects(()=>db.query(sql,['20000000-0000-4000-8000-000000000002',customer,product,1,2,null]),e=>e.code==='40001');
  const auto=(await db.query(sql,['20000000-0000-4000-8000-000000000002',customer,product,2,2,null])).rows[0].id;
  assert.equal((await db.query('select total_kg from seller_sales where id=$1',[auto])).rows[0].total_kg,'0.900');
  assert.equal((await db.query('select count(*)::int n from commercial_stock_movements')).rows[0].n,0);
  await actor(db,'reparto');assert.equal((await db.query('select * from seller_sales')).rows.length,1);
  await actor(db,'cobranzas');assert.equal((await db.query('select * from seller_sales')).rows.length,0);
  await assert.rejects(()=>db.query(sql,args),e=>e.code==='42501');
 }finally{await db.close();}
});
