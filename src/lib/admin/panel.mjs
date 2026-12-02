import { hasPermission } from "../auth/permissions.mjs";
import { PORTIONING_ENABLED } from "../production/features.mjs";
import { SELLER_CUSTOMERS_ENABLED } from "./features.mjs";

export function getPanelContent(roles) {
  const manageUsers = hasPermission(roles, "users.manage");
  const catalog = hasPermission(roles, "catalog.manage");
  const customers = SELLER_CUSTOMERS_ENABLED && hasPermission(roles, "seller_clients.manage");
  const stock = hasPermission(roles, "stock.read");
  const stockManage = hasPermission(roles, "stock.manage");

  const navigation = [
    { href: "/admin", label: "Inicio", icon: "home" },
    ...(hasPermission(roles, "production.manage") ? [{ href: "/admin/production", label: "Elaboraciones", icon: "orders" }] : []),
    ...(PORTIONING_ENABLED && hasPermission(roles, "production.manage") ? [{ href: "/admin/portioning", label: "Fraccionamiento", icon: "stock" }] : []),
    ...(hasPermission(roles, "production.manage") ? [{ href: "/admin/dispatches", label: "Despachos", icon: "delivery" }] : []),
    ...(stock ? [{ href: "/admin/stock", label: stockManage ? "Stock" : "Mi stock", icon: "stock" }] : []),
    ...(customers ? [{ href: "/admin/customers", label: "Clientes", icon: "users" }] : []),
    ...(hasPermission(roles, "dairy_customers.manage") ? [{ href: "/admin/dairy-customers", label: "Clientes por mayor", icon: "users" }] : []),
    ...(manageUsers ? [{ href: "/admin/settings", label: "Configuración", icon: "settings", activePaths: ["/admin/settings","/admin/products","/admin/users"] }] : []),
    { href: "/admin/account", label: "Mi cuenta", icon: "account" },
  ];

  return { summaries: [], navigation, upcoming: [], showMap: false, showAlerts: false, manageUsers, catalog, customers, stock, stockManage };
}
