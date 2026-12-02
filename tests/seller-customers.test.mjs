import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids,sessionId} from './helpers/database.mjs';
import {readFile} from 'node:fs/promises';
const migration='202612020001_seller_customers.sql';
const second='00000000-0000-4000-8000-000000000004';
const data={name:'Cliente nuevo',phone:'+59899123456',address_text:'Calle de prueba 123, Montevideo',notes:'Timbre'};
let db;
async function seller2(){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[second,JSON.stringify({sub:second,session_id:sessionId(second)})]);await db.exec('set role authenticated');}
before(async()=>{
 db=await database({through:migration});
 await db.query("insert into staff_invitations(email,name,roles) values('seller2@example.com','Vendedor 2',array['reparto'])");
 await db.query("insert into auth.users(id,email,email_confirmed_at,encrypted_password) values($1,'seller2@example.com',now(),'test-hash')",[second]);
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId(second),second]);
 await db.query('update staff_profiles set onboarding_required=false where id=$1',[second]);
});
after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('begin');await actor(db,'reparto');});afterEach(async()=>{await db.exec('rollback');});
async function save(values=data,id=null,version=null,addressVersion=null){return(await db.query('select public.save_seller_customer($1,$2,$3,$4) id',[id,version,addressVersion,values])).rows[0].id;}
async function rejects(operation,code){await db.exec('savepoint expected_error');await assert.rejects(operation,error=>error.code===code);await db.exec('rollback to savepoint expected_error');}
test('vendedor crea ficha y direccion compartidas sin elegir propietario ni coordenadas',async()=>{
 const id=await save();const row=(await db.query('select * from commercial_customers where id=$1',[id])).rows[0];assert.equal(row.created_by,ids.reparto);
 const address=(await db.query('select * from commercial_addresses where customer_id=$1',[id])).rows[0];assert.equal(address.address_text,data.address_text);assert.equal(address.latitude,null);assert.equal(address.longitude,null);
 await actor(db,'admin');assert.equal((await db.query("select count(*)::int n from access_audit where action='seller_customer.created'")).rows[0].n,1);
});
test('todos los vendedores ven y editan clientes; creador permanece y cambios se auditan',async()=>{
 const id=await save();await seller2();
 assert.equal((await db.query('select * from commercial_customers')).rows.length,1);
 assert.equal((await db.query('select * from commercial_addresses')).rows.length,1);
 await save({...data,name:'Contacto corregido'},id,1,1);
 const row=(await db.query('select * from commercial_customers where id=$1',[id])).rows[0];
 assert.equal(row.created_by,ids.reparto);assert.equal(row.updated_by,second);assert.equal(row.name,'Contacto corregido');
 assert.equal('seller_id' in row,false);
 const authors=(await db.query('select * from public.seller_customer_authors()')).rows;
 assert.equal(authors.length,1);assert.equal(authors[0].id,ids.reparto);assert.deepEqual(Object.keys(authors[0]).sort(),['id','name']);
 await rejects(()=>save(),'23505');
 await actor(db,'admin');
 const event=(await db.query("select actor_id,details from access_audit where action='seller_customer.updated'")).rows[0];
 assert.equal(event.actor_id,second);assert.equal(event.details.after.created_by,ids.reparto);
});
test('versiones de contacto y direccion se verifican juntas con rollback atomico',async()=>{
 const id=await save();await save({...data,name:'Nombre corregido'},id,1,1);
 await rejects(()=>save(data,id,1,2),'40001');await rejects(()=>save(data,id,2,1),'40001');
 const row=(await db.query('select name,version from commercial_customers where id=$1',[id])).rows[0];assert.equal(row.name,'Nombre corregido');assert.equal(row.version,2);
 assert.equal((await db.query('select version from commercial_addresses where customer_id=$1',[id])).rows[0].version,2);
});
test('datos obligatorios y campos permitidos se validan en base',async()=>{
 for(const value of [{...data,address_text:''},{...data,phone:'099123456'},{...data,name:null},{...data,latitude:0},{...data,roles:['admin']}])await rejects(()=>save(value),'22023');
 assert.equal((await db.query('select * from commercial_customers')).rows.length,0);
});
test('RLS y RPC no permiten escrituras directas, cobranzas ni cuenta desactivada',async()=>{
 const id=await save();await rejects(()=>db.query('update commercial_customers set created_by=$1 where id=$2',[second,id]),'42501');
 await actor(db,'cobranzas');assert.equal((await db.query('select * from commercial_customers')).rows.length,0);await rejects(()=>save(),'42501');
 await db.exec('reset role;set role anon');await rejects(()=>save(),'42501');
 await db.exec('reset role');await db.query('update staff_profiles set active=false where id=$1',[ids.reparto]);await actor(db,'reparto');assert.equal((await db.query('select * from commercial_customers')).rows.length,0);await rejects(()=>save(),'42501');
});
test('RPC anteriores de mapa, reparto, stock y clientes ya no son ejecutables',async()=>{
 await actor(db,'admin');
 for(const statement of ["select public.save_commercial_customer(null,null,'{}')","select public.save_commercial_customer_form(null,null,null,'{}')","select public.save_commercial_coverage(null,'[]',false)","select public.commercial_point_coverage(0,0)","select public.commercial_delivery_orders()","select public.commercial_delivery_history(null)","select public.operate_commercial_delivery(null,null,null,'reserve',null,null)","select public.record_commercial_stock(null,null,null,'entry',1,null,null)"])await rejects(()=>db.query(statement),'42501');
 assert.equal((await db.query("select private.has_access('deliveries.operate') allowed")).rows[0].allowed,false);
});
test('elaboraciones, despachos mayoristas e indicadores siguen operando en el esquema nuevo',async()=>{
 await actor(db,'admin');
 await db.query('select public.save_production_batch(null,null,$1)',[{elaboration_date:'2026-12-02',milk_liters:'1000',provolone_count:20,parmesan_count:0}]);
 const wholesale=(await db.query('select public.save_dairy_customer(null,null,$1) id',[{name:'Mayorista',active:true,provolone_price_per_kg:'300'}])).rows[0].id;
 await db.query('select public.save_dairy_dispatch(null,null,gen_random_uuid(),$1)',[{dispatch_date:'2026-12-02',destination:'customer',customer_id:wholesale,provolone_count:2,provolone_kg:'10',parmesan_count:0,parmesan_kg:null,portion_count:0,portion_kg:null}]);
 const result=(await db.query("select public.commercial_dashboard('2026-12-01','2026-12-31') result")).rows[0].result;
 assert.equal(result.amount,'3000.00');assert.equal(result.production_batches,'1');assert.equal(result.provolone_count,'2');
});
test('migracion conserva clientes compartidos, saldos y movimientos historicos',async()=>{
 const legacy=await database();
 try{
  await actor(legacy,'admin');const id=(await legacy.query('select public.save_commercial_customer_form(null,null,null,$1) id',[data])).rows[0].id;
  const product=(await legacy.query('select public.save_commercial_product(null,null,$1) id',[{sku:'DEMO',name:'Paquete',active:false}])).rows[0].id;
  await legacy.query("select public.record_commercial_stock(gen_random_uuid(),$1,$2,'entry',30,null,null)",[ids.reparto,product]);
  await legacy.exec('reset role');await legacy.exec(await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));await actor(legacy,'admin');
  const row=(await legacy.query('select created_by,name from commercial_customers where id=$1',[id])).rows[0];assert.equal(row.created_by,null);assert.equal(row.name,data.name);
  assert.equal((await legacy.query('select balance from commercial_stock_accounts')).rows[0].balance,30);assert.equal((await legacy.query('select count(*)::int n from commercial_stock_movements')).rows[0].n,1);
  await actor(legacy,'reparto');assert.equal((await legacy.query('select * from commercial_customers')).rows.length,1);
 }finally{await legacy.close();}
});
