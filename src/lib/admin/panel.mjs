import { hasPermission } from "../auth/permissions.mjs";
import { PORTIONING_ENABLED } from "../production/features.mjs";
import { SELLER_CUSTOMERS_ENABLED } from "./features.mjs";

export function getHomeNavigation(roles){
 const seller=roles.includes('reparto')&&!roles.includes('admin');
 const homeRoles=seller?roles.filter(role=>role!=='reparto'):roles;
 const retail=getPanelContent(homeRoles).navigation.filter(item=>item.group==='retail'&&item.href!=='/admin/products');
 return [
  ...(seller?[{href:'/admin/dashboard#mi-stock',label:'Mi Stock',icon:'stock'},{href:'/admin/dashboard#pedidos',label:'Pedidos',icon:'orders'}]:[]),
  ...(hasPermission(homeRoles,'dispatches.read')?[{href:'/admin/dispatches',label:'Pedidos / Despachos',icon:'delivery'}]:[]),
  ...(hasPermission(homeRoles,'production.edit')?[{href:'/admin/production',label:'Elaboraciones',icon:'orders'}]:[]),
  ...retail.map(item=>({...item,label:item.href==='/admin/stock'?'Vendedores e Inventarios':'Clientes particulares'})),
  ...(hasPermission(homeRoles,'production.manage')&&hasPermission(homeRoles,'dairy_customers.manage')?[{href:'/admin/results',label:'Resultados',icon:'chart'}]:[]),
 ];
}

export function getPanelContent(roles) {
  const manageUsers = hasPermission(roles, "users.manage");
  const catalog = hasPermission(roles, "catalog.manage");
  const customers = SELLER_CUSTOMERS_ENABLED && hasPermission(roles, "seller_clients.read");
  const stock = hasPermission(roles, "stock.read");
  const stockManage = hasPermission(roles, "stock.manage");

  const navigation = [
    ...(hasPermission(roles, "production.edit") ? [{ href: "/admin/production", label: "Elaboraciones", icon: "orders" }] : []),
    ...(PORTIONING_ENABLED && hasPermission(roles, "production.manage") ? [{ href: "/admin/portioning", label: "Fraccionamiento", icon: "stock" }] : []),
    ...(hasPermission(roles, "dispatches.read") ? [{ href: "/admin/dispatches", label: "Despachos", icon: "delivery" }] : []),
    ...(customers ? [{ href: "/admin/customers", label: "Clientes particulares", icon: "users", group: "retail" }] : []),
    ...(stock ? [{ href: "/admin/stock", label: "Inventario", icon: "stock", group: "retail" }] : []),
    ...(catalog ? [{ href: "/admin/products", label: "Productos por menor", icon: "stock", group: "retail" }] : []),
  ];

  return { summaries: [], navigation, upcoming: [], showMap: false, showAlerts: false, manageUsers, catalog, customers, stock, stockManage };
}
