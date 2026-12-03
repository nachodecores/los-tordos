import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
test('retirar estado mayorista conserva clientes/precios y permite despachar a todos',async()=>{
 const db=await database({through:'202612020012_historical_cheese_weights.sql'});
 try{
  await actor(db,'admin');
  const data={name:'Cliente',provolone_price_per_kg:'395.25',parmesan_price_per_kg:null,portion_price_per_package:null};
  const id=(await db.query('select save_dairy_customer(null,null,$1) id',[{...data,active:true}])).rows[0].id;
  const dispatchData={dispatch_date:'2026-12-02',destination:'customer',customer_id:id,provolone_count:2,provolone_kg:'10',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null};
  const dispatch=(await db.query('select save_dairy_dispatch(null,null,$1,$2) id',[randomUUID(),dispatchData])).rows[0].id;
  await db.query('select save_dairy_customer($1,1,$2)',[id,{...data,active:false}]);
  await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/202612020013_remove_wholesale_customer_status.sql',import.meta.url),'utf8'));
  assert.equal((await db.query("select * from information_schema.columns where table_name='dairy_customers' and column_name='active'")).rows.length,0);
  await actor(db,'admin');
  let customer=(await db.query('select * from dairy_customer_profiles where id=$1',[id])).rows[0];
  assert.equal(customer.provolone_price_per_kg,'395.25');assert.equal('active' in customer,false);
  await db.query('select save_dairy_customer($1,2,$2)',[id,{...data,name:'Nombre corregido',provolone_price_per_kg:'410.50'}]);
  await db.query('select save_dairy_dispatch(null,null,$1,$2)',[randomUUID(),dispatchData]);
  assert.equal((await db.query('select provolone_price_per_kg from dairy_dispatch_valuations where dispatch_id=$1',[dispatch])).rows[0].provolone_price_per_kg,'395.25');
  await assert.rejects(()=>db.query('select save_dairy_customer($1,2,$2)',[id,data]),e=>e.code==='40001');
  await assert.rejects(()=>db.query('select save_dairy_customer(null,null,$1)',[{...data,active:true}]),e=>e.code==='22023');
  assert.ok((await db.query('select save_dairy_customer(null,null,$1) id',[{name:'Nuevo'}])).rows[0].id);
  for(const role of ['reparto','cobranzas']){await actor(db,role);assert.equal((await db.query('select * from dairy_customer_profiles')).rows.length,0);await assert.rejects(()=>db.query('select save_dairy_customer(null,null,$1)',[data]),e=>e.code==='42501');}
 }finally{await db.close();}
});
