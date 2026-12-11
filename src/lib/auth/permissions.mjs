// "reparto" conserva los ids y roles existentes; su funcion vigente es Vendedor.
export const ROLES = Object.freeze({
  produccion: "Producción",
  admin: "Administración", reparto: "Vendedor",
  cobranzas: "Cobranzas", logistica: "Logística",
});
const grants = {
  produccion: ["dairy_stock.read", "production.edit", "dispatches.read", "dispatches.edit", "dispatches.create"],
  logistica: ["dispatches.read", "dispatches.edit", "dispatches.deliver"],
  admin: ["dairy_stock.read", "production.edit", "dispatches.create", "costs.manage", "dispatches.read", "dispatches.edit", "dispatches.deliver", "dairy_customers.manage", "production.manage", "stock.manage", "stock.read", "catalog.manage", "customers.manage", "users.manage", "seller_clients.read", "seller_clients.manage", "collections.manage"],
  reparto: ["stock.read", "seller_clients.read", "seller_clients.manage"],
  cobranzas: ["collections.manage", "seller_clients.read"],
};
export function hasPermission(roles, permission) {
  return roles.some((role) => grants[role]?.includes(permission));
}
export function normalizeEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Ingresá un correo válido.");
  return email;
}
export function validateRoles(values) {
  const roles = [...new Set(values)];
  if (!roles.length || roles.some((role) => !Object.hasOwn(ROLES, role))) throw new Error("Seleccioná al menos un rol válido.");
  return roles;
}
