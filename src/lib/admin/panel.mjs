import { hasPermission } from "../auth/permissions.mjs";
import { PORTIONING_ENABLED } from "../production/features.mjs";
import { SELLER_CUSTOMERS_ENABLED } from "./features.mjs";

export function getPanelContent(roles) {
  const manageUsers = hasPermission(roles, "users.manage");
  const catalog = hasPermission(roles, "catalog.manage");
  const customers = SELLER_CUSTOMERS_ENABLED && hasPermission(roles, "seller_clients.read");
  const stock = hasPermission(roles, "stock.read");
  const stockManage = hasPermission(roles, "stock.manage");

  const navigation = [
    { href: "/admin", label: "Inicio", icon: "home" },
    ...(hasPermission(roles,"production.manage")&&hasPermission(roles,"dairy_customers.manage") ? [{href:"/admin/dashboard",label:"Panel de Control",icon:"chart"}] : []),
    ...(hasPermission(roles, "production.manage") ? [{ href: "/admin/production", label: "Elaboraciones", icon: "orders" }] : []),
    ...(PORTIONING_ENABLED && hasPermission(roles, "production.manage") ? [{ href: "/admin/portioning", label: "Fraccionamiento", icon: "stock" }] : []),
    ...(hasPermission(roles, "production.manage") ? [{ href: "/admin/dispatches", label: "Despachos", icon: "delivery" }] : []),
    ...(hasPermission(roles, "production.manage") ? [{ href: "/admin/dairy-stock", label: "Stock quesería", icon: "stock" }] : []),
    ...(hasPermission(roles, "dairy_customers.manage") ? [{ href: "/admin/dairy-customers", label: "Clientes por mayor", icon: "users" }] : []),
    ...(customers ? [{ href: "/admin/customers", label: "Clientes por menor", icon: "users", group: "retail" }] : []),
    ...(stock ? [{ href: "/admin/stock", label: "Stock por menor", icon: "stock", group: "retail" }] : []),
    ...(catalog ? [{ href: "/admin/products", label: "Productos por menor", icon: "stock", group: "retail" }] : []),
    ...(manageUsers ? [{ href: "/admin/users", label: "Usuarios", icon: "users" }] : []),
    { href: "/admin/account", label: "Mi cuenta", icon: "account" },
  ];

  return { summaries: [], navigation, upcoming: [], showMap: false, showAlerts: false, manageUsers, catalog, customers, stock, stockManage };
}
