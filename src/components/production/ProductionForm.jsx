import DateInput from "@/components/commercial/DateInput";
import Link from "next/link";
import AuthForm from "@/components/auth/AuthForm";
import { FormIds } from "@/components/commercial/CommercePage";
import { saveProduction } from "@/app/admin/production/actions";
import {standardProduction} from '@/lib/production/defaults.mjs';

export default function ProductionForm({ batch,defaults }) {
  const values=batch??defaults??standardProduction();
  return <AuthForm action={saveProduction} submitLabel={batch ? "Guardar cambios" : "Registrar elaboración"}>
    <FormIds record={batch} />
    <label>Fecha<DateInput name="elaboration_date" required defaultValue={values.elaboration_date} /></label>
    <label>Litros de leche<input name="milk_liters" inputMode="decimal" required defaultValue={values.milk_liters} /></label>
    <div className="commerce-form-row">
      <label>Hormas de provolone<input name="provolone_count" type="number" min="0" max="2147483647" step="1" required defaultValue={values.provolone_count} /></label>
      <label>Hormas de parmesano<input name="parmesan_count" type="number" min="0" max="2147483647" step="1" required defaultValue={values.parmesan_count} /></label>
    </div>
    <label>Comentario<textarea className="production-comment-input" name="comment" rows={3} maxLength={1000} defaultValue={values.comment??''}/></label>
    <Link href="/admin/production">Volver a elaboraciones</Link>
  </AuthForm>;
}
