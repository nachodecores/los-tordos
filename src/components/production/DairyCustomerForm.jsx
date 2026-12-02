import Link from "next/link";
import DecimalInput from "@/components/commercial/DecimalInput";
import AuthForm from "@/components/auth/AuthForm";
import { FormIds } from "@/components/commercial/CommercePage";
import { saveDairyCustomer } from "@/app/admin/dairy-customers/actions";

export default function DairyCustomerForm({ customer }) {
  return <AuthForm action={saveDairyCustomer} submitLabel={customer ? "Guardar cambios" : "Crear cliente"}>
    <FormIds record={customer} />
    <label>Nombre<input name="name" required maxLength={160} defaultValue={customer?.name ?? ""} /></label>
    <label className="access-checkbox"><input name="active" type="checkbox" defaultChecked={customer?.active ?? true} />Cliente activo</label>
    <h2>Precios acordados</h2>
    <p className="panel-muted">En pesos uruguayos. Podés dejar pendientes los productos que este cliente no compra.</p>
    <label>Provolone · $ por kg<DecimalInput decimals={0} name="provolone_price_per_kg" inputMode="decimal" placeholder="Sin definir" defaultValue={customer?.provolone_price_per_kg ?? ""} /></label>
    <label>Parmesano · $ por kg<DecimalInput decimals={0} name="parmesan_price_per_kg" inputMode="decimal" placeholder="Sin definir" defaultValue={customer?.parmesan_price_per_kg ?? ""} /></label>
    <label>Fraccionado · $ por paquete<DecimalInput decimals={0} name="portion_price_per_package" inputMode="decimal" placeholder="Sin definir" defaultValue={customer?.portion_price_per_package ?? ""} /></label>
    <Link href="/admin/dairy-customers">Volver a clientes por mayor</Link>
  </AuthForm>;
}
