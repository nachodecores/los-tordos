import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {database,actor,ids,sessionId} from './helpers/database.mjs';
let db;
before(async()=>{db=await database({through:'202612070003_reinvite_deleted_staff.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});
afterEach(async()=>{await db.exec('rollback');});
async function rejects(fn,code){await db.exec('savepoint invalid');await assert.rejects(fn,e=>e.code===code);await db.exec('rollback to savepoint invalid');}
test('reinvita conservando id, correo y referencias; exige activacion y revoca sesiones anteriores',async()=>{
 const previous=(await db.query("select id from staff_invitations where email='reparto@example.com'")).rows[0];
 await db.query('select delete_staff_user($1)',[ids.reparto]);
 const next=(await db.query("select reserve_staff_invitation('reparto@example.com','Nombre nuevo',array['cobranzas']) id")).rows[0];
 assert.equal(next.id,previous.id);
 const profile=(await db.query('select * from staff_profiles where id=$1',[ids.reparto])).rows[0];
 assert.equal(profile.deleted_at,null);assert.equal(profile.active,true);assert.equal(profile.onboarding_required,true);assert.deepEqual(profile.roles,['cobranzas']);assert.equal(profile.name,'Nombre nuevo');
 const invitation=(await db.query('select * from staff_invitations where id=$1',[next.id])).rows[0];
 assert.equal(invitation.auth_user_id,ids.reparto);assert.equal(invitation.delivery_status,'pending');assert.equal(invitation.sent_at,null);
 await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from auth.sessions where user_id=$1',[ids.reparto])).rows[0].n,0);
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId(ids.reparto),ids.reparto]);
 await actor(db,'reparto');assert.equal((await db.query("select private.has_access('collections.manage') access")).rows[0].access,false);
 await db.query('select complete_staff_onboarding()');assert.equal((await db.query("select private.has_access('collections.manage') access")).rows[0].access,true);
 await actor(db,'admin');assert.equal((await db.query("select count(*)::int n from access_audit where action='user.reinvited'")).rows[0].n,1);
});
test('no reasigna usuarios activos ni permite a vendedores rehabilitar una baja',async()=>{
 await rejects(()=>db.query("select reserve_staff_invitation('reparto@example.com','Otro',array['admin'])"),'23505');
 await db.query('select delete_staff_user($1)',[ids.cobranzas]);await actor(db,'reparto');
 await rejects(()=>db.query("select reserve_staff_invitation('cobranzas@example.com','Otro',array['admin'])"),'42501');
});
test('mantiene las invitaciones nuevas y rechaza roles no vigentes',async()=>{
 const result=(await db.query("select reserve_staff_invitation('nueva@example.com','Nueva',array['reparto']) id")).rows[0];
 assert.ok(result.id);assert.equal((await db.query('select auth_user_id from staff_invitations where id=$1',[result.id])).rows[0].auth_user_id,null);
 await rejects(()=>db.query("select reserve_staff_invitation('otra@example.com','Otra',array['mayorista'])"),'22023');
});
