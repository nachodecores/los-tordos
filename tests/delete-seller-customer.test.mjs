import test from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';

test('baja de cliente conserva antecedentes, controla versiones y bloquea modificaciones posteriores',async()=>{
 const db=await database({through:'202612020002_customer_table.sql'});
 try{
  await actor(db,'reparto');
  const data={name:'Cliente',phone:'+59899123456',address_text:'Calle 123',notes:''};
  const id=(await db.query('select save_seller_customer(null,null,null,$1) id',[data])).rows[0].id;
  await assert.rejects(()=>db.query('select delete_seller_customer($1,2)',[id]),error=>error.code==='40001');
  await actor(db,'cobranzas');
  await assert.rejects(()=>db.query('select delete_seller_customer($1,1)',[id]),error=>error.code==='42501');
  await actor(db,'admin');
  await db.query('select delete_seller_customer($1,1)',[id]);
  assert.equal((await db.query('select * from commercial_customers where id=$1',[id])).rows.length,0);
  assert.equal((await db.query('select * from commercial_addresses where customer_id=$1',[id])).rows.length,0);
  await actor(db,'reparto');
  await assert.rejects(()=>db.query('select save_seller_customer($1,2,1,$2)',[id,data]),error=>error.code==='P0002');
  await assert.rejects(()=>db.query('select delete_seller_customer($1,2)',[id]),error=>error.code==='P0002');
  await db.exec('reset role');
  const row=(await db.query('select * from commercial_customers where id=$1',[id])).rows[0];
  assert.ok(row.deleted_at);assert.equal(row.created_by,ids.reparto);
  assert.equal((await db.query('select * from commercial_addresses where customer_id=$1',[id])).rows.length,1);
  assert.equal((await db.query("select * from access_audit where action='seller_customer.deleted'")).rows.length,1);
 }finally{await db.close();}
});
