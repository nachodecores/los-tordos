import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids} from './helpers/database.mjs';
let db;
before(async()=>{db=await database({through:'202612070002_delete_staff_users.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});
afterEach(async()=>{await db.exec('rollback');});
async function rejects(fn,code){await db.exec('savepoint expected_failure');await assert.rejects(fn,e=>e.code===code);await db.exec('rollback to savepoint expected_failure');}
test('eliminar bloquea acceso, conserva autores y es idempotente',async()=>{
 await db.exec('reset role');
 const customer=(await db.query("insert into commercial_customers(name,phone,created_by) values('Comprador','+59899123456',$1) returning id",[ids.reparto])).rows[0];
 await actor(db,'admin');
 await db.query('select delete_staff_user($1)',[ids.reparto]);await db.query('select delete_staff_user($1)',[ids.reparto]);
 const profile=(await db.query('select * from staff_profiles where id=$1',[ids.reparto])).rows[0];assert.equal(profile.active,false);assert.ok(profile.deleted_at);
 assert.equal((await db.query("select count(*)::int n from access_audit where action='user.deleted' and target_id=$1",[ids.reparto])).rows[0].n,1);
 await rejects(()=>db.query("select update_staff_access($1,'Reactivar',array['reparto'],true)",[ids.reparto]),'P0002');
 await db.exec('reset role');
 assert.equal((await db.query('select created_by from commercial_customers where id=$1',[customer.id])).rows[0].created_by,ids.reparto);
 assert.equal((await db.query('select count(*)::int n from auth.users where id=$1',[ids.reparto])).rows[0].n,1);
 await actor(db,'reparto');
 assert.equal((await db.query('select staff_session_is_valid() valid')).rows[0].valid,false);
 assert.equal((await db.query("select private.has_access('seller_clients.read') valid")).rows[0].valid,false);
});
test('rechaza eliminacion propia y mantiene ultimo administrador',async()=>{
 await rejects(()=>db.query('select delete_staff_user($1)',[ids.admin]),'23514');
 await rejects(()=>db.query("select update_staff_access($1,'Admin',array['admin'],false)",[ids.admin]),'23514');
 assert.equal((await db.query('select deleted_at from staff_profiles where id=$1',[ids.admin])).rows[0].deleted_at,null);
});
test('roles sin administracion no pueden eliminar usuarios',async()=>{
 for(const role of ['reparto','cobranzas']){await actor(db,role);await rejects(()=>db.query('select delete_staff_user($1)',[ids.admin]),'42501');}
});
test('la base impide reactivar una baja incluso con escritura privilegiada',async()=>{
 await db.query('select delete_staff_user($1)',[ids.reparto]);
 await db.exec('reset role');await rejects(()=>db.query('update staff_profiles set active=true where id=$1',[ids.reparto]),'23514');
});
