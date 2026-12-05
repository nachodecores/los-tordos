import test from 'node:test';
import assert from 'node:assert/strict';
import {getPanelContent} from '../src/lib/admin/panel.mjs';
import {hasPermission,ROLES} from '../src/lib/auth/permissions.mjs';
test('administracion tiene Productos y Usuarios en el menu sin Configuracion ni reparto antiguo',()=>{
 const panel=getPanelContent(['admin']);
 assert.equal(panel.showMap,false);assert.equal(panel.showAlerts,false);assert.deepEqual(panel.summaries,[]);
 for(const path of ['/admin/dashboard','/admin/production','/admin/dispatches','/admin/customers','/admin/dairy-customers','/admin/products','/admin/users'])assert.ok(panel.navigation.some(item=>item.href===path));
 for(const path of ['/admin/dairy-stock','/admin/settings','/admin/orders','/admin/coverage','/admin/portioning'])assert.equal(panel.navigation.some(item=>item.href===path),false);
 const retail=panel.navigation.filter(item=>item.group==='retail');
 assert.deepEqual(retail.map(item=>item.label),['Clientes por menor','Stock por menor','Productos por menor']);
 const start=panel.navigation.indexOf(retail[0]);
 assert.deepEqual(panel.navigation.slice(start,start+3),retail);
});
test('vendedor ve clientes compartidos y stock historico sin gestion financiera o de usuarios',()=>{
 const panel=getPanelContent(['reparto']);assert.equal(ROLES.reparto,'Vendedor');
 assert.equal(panel.navigation.find(item=>item.href==='/admin/customers').label,'Clientes por menor');
 assert.equal(panel.navigation.find(item=>item.href==='/admin/stock').label,'Stock por menor');
 assert.ok(panel.navigation.some(item=>item.href==='/admin/stock'));assert.equal(panel.showMap,false);assert.deepEqual(panel.upcoming,[]);
 for(const permission of ['deliveries.operate','deliveries.manage','seller_clients.assign','users.manage','collections.manage'])assert.equal(hasPermission(['reparto'],permission),false);
 assert.equal(hasPermission(['reparto'],'seller_clients.manage'),true);
 for(const path of ['/admin/dashboard','/admin/products','/admin/users','/admin/settings','/admin/dairy-stock'])assert.equal(panel.navigation.some(item=>item.href===path),false);
});
test('cobranzas consulta clientes e historial sin editar clientes ni acceder a produccion o mapas',()=>{
 const panel=getPanelContent(['cobranzas']);assert.deepEqual(panel.navigation.map(item=>item.href),['/admin','/admin/customers','/admin/account']);
 assert.equal(hasPermission(['cobranzas'],'seller_clients.manage'),false);
 assert.equal(panel.showMap,false);assert.deepEqual(panel.summaries,[]);
});
test('roles combinados mantienen sus permisos sin recuperar la operativa retirada',()=>{
 assert.equal(hasPermission(['reparto','cobranzas'],'collections.manage'),true);
 assert.equal(hasPermission(['admin'],'deliveries.operate'),false);
});
test('roles desconocidos solo conservan inicio y cuenta',()=>{
 for(const roles of [['mayorista'],['unknown'],[]])assert.deepEqual(getPanelContent(roles).navigation.map(item=>item.href),['/admin','/admin/account']);
});

test('logistica consulta y corrige despachos existentes y registra entregas',()=>{
 assert.deepEqual(getPanelContent(['logistica']).navigation.map(item=>item.href),['/admin','/admin/dispatches','/admin/account']);
 assert.equal(hasPermission(['logistica'],'dispatches.deliver'),true);
 assert.equal(hasPermission(['logistica'],'dispatches.edit'),true);
 for(const permission of ['production.manage','dairy_customers.manage','users.manage'])assert.equal(hasPermission(['logistica'],permission),false);
});
