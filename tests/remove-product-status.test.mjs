import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
test('retira columna de estado, conserva productos y ofrece todos en ventas',async()=>{
 const db=await database({through:'202612020004_seller_sales.sql'});
 try{
  await actor(db,'admin');
  const data={sku:'P450',name:'Provo',nominal_weight_grams:450,price_per_kg:'1000'};
  const id=(await db.query('select save_commercial_product(null,null,$1) id',[{...data,active:false}])).rows[0].id;
  const incomplete=(await db.query('select save_commercial_product(null,null,$1) id',[{sku:'OLD',name:'Sin precio',active:false}])).rows[0].id;
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Cliente',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/202612020005_remove_product_status.sql',import.meta.url),'utf8'));
  assert.equal((await db.query("select * from information_schema.columns where table_name='commercial_products' and column_name='active'")).rows.length,0);
  await actor(db,'admin');
  const row=(await db.query('select * from commercial_products where id=$1',[id])).rows[0];
  assert.equal(row.unit_price,'450.00');assert.equal('active' in row,false);
  await db.query('select save_commercial_product($1,1,$2)',[id,{...data,price_per_kg:'1100'}]);
  await assert.rejects(()=>db.query('select save_commercial_product(null,null,$1)',[{sku:'BAD',name:'Incompleto'}]),e=>e.code==='22023');
  await assert.rejects(()=>db.query('select save_commercial_product(null,null,$1)',[{...data,active:true}]),e=>e.code==='22023');
  await actor(db,'reparto');
  const products=(await db.query('select * from seller_sale_products()')).rows;
  assert.equal(products.length,2);assert.ok(products.some(p=>p.id===incomplete));
  const args=['20000000-0000-4000-8000-000000000001',customer,id,2,2,null];
  const sale=(await db.query('select register_seller_sale($1,$2,$3,$4,$5,$6) id',args)).rows[0].id;
  assert.equal((await db.query('select total_amount from seller_sales where id=$1',[sale])).rows[0].total_amount,'990.00');
  await assert.rejects(()=>db.query('select register_seller_sale($1,$2,$3,$4,$5,$6)',['20000000-0000-4000-8000-000000000002',customer,incomplete,1,2,null]),e=>e.code==='22023');
  await db.query('select * from commercial_stock_balances()');
 }finally{await db.close();}
});
