import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
import {hasPermission,validateRoles} from '../src/lib/auth/permissions.mjs';
import {getPanelContent} from '../src/lib/admin/panel.mjs';
test('Produccion solo tiene acceso a las dos planillas y su cuenta',()=>{
 assert.deepEqual(validateRoles(['produccion']),['produccion']);
 for(const permission of ['production.edit','dispatches.read','dispatches.edit','dispatches.create'])assert.equal(hasPermission(['produccion'],permission),true);
 for(const permission of ['production.manage','dispatches.deliver','dairy_customers.manage','users.manage','costs.manage','stock.manage','catalog.manage'])assert.equal(hasPermission(['produccion'],permission),false);
 assert.deepEqual(getPanelContent(['produccion']).navigation.map(row=>row.href),['/admin/production','/admin/dispatches','/admin/account']);
});
test('base permite crear/corregir y deniega eliminacion, entregas, finanzas y clientes',async()=>{
 const db=await database({through:'202612100001_production_role.sql'});
 try{
  await actor(db,'admin');
  await db.query("select reserve_staff_invitation('production@example.com','Produccion',array['produccion'])");
  const id=randomUUID(),session=randomUUID();
  await db.exec('reset role');
  await db.query("insert into auth.users(id,email,email_confirmed_at,encrypted_password) values($1,'production@example.com',now(),'test')",[id]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,id]);
  await db.query('update staff_profiles set onboarding_required=false where id=$1',[id]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id,JSON.stringify({session_id:session})]);
  await db.exec('set role authenticated');
  const production={elaboration_date:'2026-12-09',milk_liters:'1000',provolone_count:18,parmesan_count:4,comment:'Prueba'};
  const batch=(await db.query('select save_production_batch(null,null,$1) id',[production])).rows[0].id;
  await db.query('select save_production_batch($1,1,$2)',[batch,{...production,provolone_count:17}]);
  assert.equal((await db.query('select provolone_count from production_batches where id=$1',[batch])).rows[0].provolone_count,17);
  const payload={dispatch_date:'2026-12-10',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:'6.500',parmesan_count:1,parmesan_kg:'6',portion_count:0,portion_kg:null};
  const dispatch=(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,null) id',[randomUUID(),payload])).rows[0].id;
  await db.query('select save_dairy_dispatch_with_delivery($1,1,$2,$3,null)',[dispatch,randomUUID(),{...payload,provolone_count:3}]);
  assert.equal((await db.query('select delivered from dairy_dispatches where id=$1',[dispatch])).rows[0].delivered,false);
  await db.query('select * from dispatch_customer_options()');
  for(const [sql,args] of [
   ['select delete_production_batch($1,2)',[batch]],
   ['select delete_dairy_dispatch_row($1,2)',[dispatch]],
   ['select set_dairy_dispatch_delivery($1,2,true)',[dispatch]],
   ['select save_dairy_dispatch_with_delivery($1,2,$2,$3,true)',[dispatch,randomUUID(),payload]],
   ["select get_monthly_costs('2026-12-01')",[]],
   ['select get_dairy_stock()',[]],
   ["select reserve_staff_invitation('bad@example.com','Bad',array['admin'])",[]],
  ])await assert.rejects(()=>db.query(sql,args),error=>error.code==='42501');
  assert.equal((await db.query('select version from dairy_dispatches where id=$1',[dispatch])).rows[0].version,2);
  for(const table of ['dairy_dispatch_valuations','dairy_customer_prices','dairy_customers'])assert.equal((await db.query(`select * from ${table}`)).rows.length,0);
  await assert.rejects(()=>db.query('update dairy_dispatches set delivered=true where id=$1',[dispatch]),error=>error.code==='42501');
  await actor(db,'admin');await db.query("select update_staff_access($1,'Produccion',array['produccion'],true)",[id]);
 }finally{await db.close();}
});
