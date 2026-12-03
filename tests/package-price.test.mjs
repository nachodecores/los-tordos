import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor} from './helpers/database.mjs';
import {packagePrice,kilogramsToGrams} from '../src/lib/commercial/package-price.mjs';
test('peso en kg y precio decimal calculan el paquete sin error de coma flotante',()=>{
 assert.equal(kilogramsToGrams('0,450'),450);
 assert.equal(packagePrice(450,'1000'),'450.00');
 assert.equal(packagePrice(333,'1000.01'),'333.00');
 assert.equal(packagePrice(1,'5'),'0.01');
 assert.throws(()=>kilogramsToGrams('0.0001'));
 assert.equal(packagePrice(0,'1000'),null);
});
test('base calcula precio, rechaza importes inyectados, controla version y permisos',async()=>{
 const db=await database({through:'202612020003_package_price.sql'});
 try{
  await actor(db,'admin');
  const data={sku:'P450',name:'Provo',nominal_weight_grams:450,price_per_kg:'1000',active:true};
  const id=(await db.query('select save_commercial_product(null,null,$1) id',[data])).rows[0].id;
  assert.equal((await db.query('select unit_price from commercial_products where id=$1',[id])).rows[0].unit_price,'450.00');
  await db.query('select save_commercial_product($1,1,$2)',[id,{...data,price_per_kg:'1100'}]);
  assert.equal((await db.query('select unit_price from commercial_products where id=$1',[id])).rows[0].unit_price,'495.00');
  await assert.rejects(()=>db.query('select save_commercial_product($1,1,$2)',[id,data]),e=>e.code==='40001');
  await assert.rejects(()=>db.query('select save_commercial_product(null,null,$1)',[{...data,unit_price:'1'}]),e=>e.code==='22023');
  await assert.rejects(()=>db.query('select save_commercial_product(null,null,$1)',[{...data,price_per_kg:null}]),e=>e.code==='22023');
  await actor(db,'reparto');
  await assert.rejects(()=>db.query('select save_commercial_product(null,null,$1)',[data]),e=>e.code==='42501');
 }finally{await db.close();}
});
