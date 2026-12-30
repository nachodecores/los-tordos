import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {loadSaleOptions} from '../src/lib/commercial/sale-options.mjs';

test('resumenes conservan calculos exactos, busqueda acotada y aislamiento por vendedor',async()=>{
 const db=await database({through:'202612230007_collection_customer_prices.sql'});
 const report=async month=>(await db.query('select commercial_dashboard_unit_costs($1) result',[month])).rows[0].result;
 try{
  await actor(db,'admin');
  await db.query('select save_production_batch(null,null,$1)',[{elaboration_date:'2020-01-02',milk_liters:'1000',provolone_count:22,parmesan_count:2}]);
  const missing=await report('2020-01-01');
  await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true)',[randomUUID(),{dispatch_date:'2020-01-03',destination:'consumption',customer_id:null,provolone_count:1,provolone_kg:'3.585',parmesan_count:1,parmesan_kg:'6.399',portion_count:0,portion_kg:null}]);
  await db.exec('reset role');
  await db.query("insert into monthly_cost_entries(month,concept_key,override_amount,updated_by) values('2020-01-01','purchases',50000,$1)",[ids.admin]);
  await actor(db,'admin');
  const months=['2020-01-01','2020-02-01'];
  const before=await Promise.all(months.map(report));
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/202612300001_performance_read_models.sql',import.meta.url),'utf8'));
  await actor(db,'admin');
  assert.deepEqual(await Promise.all(months.map(report)),before);
  await db.exec('reset role');await db.exec('update dairy_dispatches set deleted_at=now()');
  await actor(db,'admin');assert.deepEqual(await report('2020-01-01'),{...missing,excluded_purchases:'50000.00'});
  const product=(await db.query('select save_commercial_product(null,null,$1) id',[{sku:'F',name:'Fetas',nominal_weight_grams:300,price_per_kg:'1000'}])).rows[0].id;
  const customer=(await db.query('select save_seller_customer(null,null,null,$1) id',[{name:'Jose Alvarez',phone:'+59899123456',address_text:'Calle 123'}])).rows[0].id;
  await db.exec('reset role');
  await db.query('insert into private.seller_commission_rates(product_id,unit_amount) values($1,100) on conflict(product_id) do update set unit_amount=100',[product]);
  await db.query('insert into commercial_stock_accounts(courier_id,product_id,balance) values($1,$2,5),($3,$2,7)',[ids.reparto,product,ids.admin]);
  await db.query("update commercial_customers set name='José Álvarez' where id=$1",[customer]);
  await actor(db,'reparto');
  const purchase=randomUUID();
  await db.query('select register_seller_purchase($1,$2,$3,$4)',[purchase,customer,[{product_id:product,version:1,quantity:1}],'transfer']);
  const sale=(await db.query('select id from seller_sales where purchase_id=$1',[purchase])).rows[0].id;
  await actor(db,'cobranzas');await db.query('select confirm_seller_sale_payment($1,$2)',[sale,'Banco']);
  await actor(db,'admin');
  const detail=(await db.query('select seller_account_detail($1) r',[ids.reparto])).rows[0].r;
  await db.query('select record_seller_commission_payment($1,$2,$3,$4,$5,$6)',[randomUUID(),ids.reparto,'25',detail.today,'transfer','Parcial']);
  const summary=(await db.query('select seller_account_summary($1) r',[ids.reparto])).rows[0].r;
  assert.deepEqual(summary.commissions,(await db.query('select seller_account_detail($1) r',[ids.reparto])).rows[0].r.commissions);
  assert.equal(summary.balance,'75.00');assert.equal(summary.movements,undefined);assert.equal(summary.sales,undefined);
  const stock=(await db.query('select * from seller_stock_balances($1)',[ids.reparto])).rows;
  assert.equal(stock.length,1);assert.equal(stock[0].courier_id,ids.reparto);
  const search=async query=>(await db.query('select * from search_sale_customers($1)',[query])).rows;
  assert.deepEqual(await search(''),[]);
  assert.equal((await search('jose alvarez'))[0].id,customer);
  assert.equal((await search('099123456'))[0].id,customer);
  assert.deepEqual(await search("' OR true --"),[]);
  await db.exec('reset role');
  for(let i=0;i<25;i++)await db.query('insert into commercial_customers(name,phone) values($1,$2)',[`Cliente ${i}`,`+59898000${String(i).padStart(3,'0')}`]);
  await actor(db,'reparto');assert.equal((await search('Cliente')).length,20);
  assert.equal((await db.query('select seller_account_summary($1) r',[ids.reparto])).rows[0].r.balance,'75.00');
  await assert.rejects(()=>db.query('select seller_account_summary($1)',[ids.admin]),e=>e.code==='42501');
  await assert.rejects(()=>db.query('select * from seller_stock_balances($1)',[ids.admin]),e=>e.code==='42501');
  await assert.rejects(()=>report('2020-01-01'),e=>e.code==='42501');
  await actor(db,'cobranzas');await assert.rejects(()=>search('Cliente'),e=>e.code==='42501');
  await db.exec('reset role');assert.equal((await db.query("select has_function_privilege('anon','public.search_sale_customers(text)','execute') allowed")).rows[0].allowed,false);
 }finally{await db.close();}
});

test('opciones de venta precargan productos sin descargar clientes y renuevan la clave',async()=>{
 const client={rpc:async name=>{assert.equal(name,'seller_sale_products');return {data:[{name:'Horma'},{name:'Tambor'},{name:'Fetas'}]};}};
 const first=await loadSaleOptions(client),second=await loadSaleOptions(client);
 assert.deepEqual(first.products.map(p=>p.name),['Horma','Fetas']);assert.deepEqual(first.customers,[]);
 assert.notEqual(first.key,second.key);
 const error={message:'offline'};assert.deepEqual(await loadSaleOptions({rpc:async()=>({error})}),{error});
});
