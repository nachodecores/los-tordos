import test from 'node:test';
import assert from 'node:assert/strict';
import {panelViews,resolvePanelView,profileForView} from '../src/lib/admin/view-mode.mjs';
import {hasPermission} from '../src/lib/auth/permissions.mjs';

test('admin alone cannot select unassigned roles',()=>{
 const profile={id:'admin-1',roles:['admin']};
 assert.equal(resolvePanelView(profile),'admin');
 assert.deepEqual(panelViews(profile),['admin']);
 for(const role of ['seller','reparto','logistica','produccion','cobranzas']) assert.equal(resolvePanelView(profile,`admin-1:${role}`),'admin');
 assert.equal(resolvePanelView(profile,'admin-2:seller'),'admin');
 assert.equal(resolvePanelView(profile,'admin-1:invalid'),'admin');
});
test('a preference cannot grant an unassigned view to a non-admin',()=>{
 assert.equal(resolvePanelView({id:'production-1',roles:['produccion']},'production-1:seller'),'produccion');
 assert.equal(resolvePanelView({id:'seller-1',roles:['reparto']},'seller-1:admin'),'reparto');
});
test('multi-role accounts keep their default and preferences do not mutate roles',()=>{
 const profile={id:'admin-1',roles:['admin','reparto']};
 assert.equal(resolvePanelView(profile),'admin');
 assert.equal(resolvePanelView(profile,'admin-1:reparto'),'reparto');
 assert.deepEqual(profile.roles,['admin','reparto']);
 assert.equal(resolvePanelView({id:'seller-1',roles:['reparto','produccion']}),'reparto');
});

test('non-admin users can select every assigned role and reject removed roles',()=>{
 const profile={id:'p',roles:['produccion','logistica','cobranzas','reparto']};
 for(const role of profile.roles) assert.equal(resolvePanelView(profile,`p:${role}`),role);
 assert.equal(resolvePanelView({id:'p',roles:['produccion']},'p:logistica'),'produccion');
 assert.deepEqual(panelViews({roles:['logistica','logistica','unknown']}),['logistica']);
});

test('active view uses its own permissions and retains assignments for switching back',()=>{
 const profile={id:'a',roles:['admin','produccion','logistica']};
 const production=profileForView(profile,'a:produccion');
 assert.deepEqual(production.roles,['produccion']);
 assert.equal(hasPermission(production.roles,'dispatches.edit'),true);
 assert.equal(hasPermission(production.roles,'dispatches.deliver'),false);
 assert.equal(hasPermission(production.roles,'users.manage'),false);
 assert.deepEqual(panelViews(production),profile.roles);
 assert.equal(hasPermission(profileForView(production,'a:admin').roles,'users.manage'),true);
 assert.deepEqual(profile.roles,['admin','produccion','logistica']);
});
