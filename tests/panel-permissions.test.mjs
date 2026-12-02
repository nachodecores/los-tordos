import test from 'node:test';
import assert from 'node:assert/strict';
import {getPanelContent} from '../src/lib/admin/panel.mjs';
import {hasPermission,ROLES} from '../src/lib/auth/permissions.mjs';
test('administracion conserva produccion, clientes y configuracion sin mapa ni pedidos antiguos',()=>{
 const panel=getPanelContent(['admin']);
 assert.equal(panel.showMap,false);assert.equal(panel.showAlerts,false);assert.deepEqual(panel.summaries,[]);
 for(const path of ['/admin/production','/admin/dispatches','/admin/customers','/admin/dairy-customers','/admin/settings'])assert.ok(panel.navigation.some(item=>item.href===path));
 for(const path of ['/admin/orders','/admin/coverage','/admin/portioning'])assert.equal(panel.navigation.some(item=>item.href===path),false);
 assert.deepEqual(panel.navigation.find(item=>item.href==='/admin/settings').activePaths,['/admin/settings','/admin/products','/admin/users']);
});
test('vendedor ve clientes compartidos y stock historico sin gestion financiera o de usuarios',()=>{
 const panel=getPanelContent(['reparto']);assert.equal(ROLES.reparto,'Vendedor');
 assert.equal(panel.navigation.find(item=>item.href==='/admin/customers').label,'Clientes');
 assert.ok(panel.navigation.some(item=>item.href==='/admin/stock'));assert.equal(panel.showMap,false);assert.deepEqual(panel.upcoming,[]);
 for(const permission of ['deliveries.operate','deliveries.manage','seller_clients.assign','users.manage','collections.manage'])assert.equal(hasPermission(['reparto'],permission),false);
 assert.equal(hasPermission(['reparto'],'seller_clients.manage'),true);
});
test('cobranzas no accede a clientes, produccion, usuarios ni mapas',()=>{
 const panel=getPanelContent(['cobranzas']);assert.deepEqual(panel.navigation.map(item=>item.href),['/admin','/admin/account']);
 assert.equal(panel.showMap,false);assert.deepEqual(panel.summaries,[]);
});
test('roles combinados mantienen sus permisos sin recuperar la operativa retirada',()=>{
 assert.equal(hasPermission(['reparto','cobranzas'],'collections.manage'),true);
 assert.equal(hasPermission(['admin'],'deliveries.operate'),false);
});
test('roles desconocidos solo conservan inicio y cuenta',()=>{
 for(const roles of [['mayorista'],['logistica'],['unknown'],[]])assert.deepEqual(getPanelContent(roles).navigation.map(item=>item.href),['/admin','/admin/account']);
});
