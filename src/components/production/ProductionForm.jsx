import DateInput from "@/components/commercial/DateInput";
import Link from "next/link";
import AuthForm from "@/components/auth/AuthForm";
import { FormIds } from "@/components/commercial/CommercePage";
import { saveProduction } from "@/app/admin/production/actions";

export default function ProductionForm({ batch }) {
  return <AuthForm action={saveProduction} submitLabel={batch ? "Guardar cambios" : "Registrar elaboración"}>
    <FormIds record={batch} />
    <label>Fecha<DateInput name="elaboration_date" required defaultValue={batch?.elaboration_date ?? ""} /></label>
    <label>Litros de leche<input name="milk_liters" inputMode="decimal" required defaultValue={batch?.milk_liters ?? ""} /></label>
    <div className="commerce-form-row">
      <label>Hormas de provolone<input name="provolone_count" type="number" min="0" max="2147483647" step="1" required defaultValue={batch?.provolone_count ?? 0} /></label>
      <label>Hormas de parmesano<input name="parmesan_count" type="number" min="0" max="2147483647" step="1" required defaultValue={batch?.parmesan_count ?? 0} /></label>
    </div>
    <Link href="/admin/production">Volver a elaboraciones</Link>
  </AuthForm>;
}
