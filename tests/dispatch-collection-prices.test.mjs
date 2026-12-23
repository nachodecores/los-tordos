import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';

test('Cobranzas consulta precios sin editar; Vendedor y Logistica no reciben acceso',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  await db.exec(await readFile(new URL('../supabase/migrations/202612230007_collection_customer_prices.sql',import.meta.url),'utf8'));
  await actor(db,'admin');
  await db.query('select save_dairy_customer(null,null,$1)',[{name:'Cliente prueba',provolone_price_per_kg:'400',parmesan_price_per_kg:'420',portion_price_per_package:null}]);
  await actor(db,'cobranzas');
  const row=(await db.query('select * from dispatch_collection_customer_prices()')).rows[0];
  assert.equal(row.name,'Cliente prueba');assert.equal(row.prices.provolone_price_per_kg,'400.00');assert.equal(row.prices.parmesan_price_per_kg,'420.00');
  await assert.rejects(db.query('update dairy_customer_prices set provolone_price_per_kg=1'),e=>e.code==='42501');
  await actor(db,'reparto');await assert.rejects(db.query('select * from dispatch_collection_customer_prices()'),e=>e.code==='42501');
 }finally{await db.close();}
});
