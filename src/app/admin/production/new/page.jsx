import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import ProductionForm from "@/components/production/ProductionForm";
import { PageHeading } from "@/components/commercial/CommercePage";
import {productionSuggestion} from '../actions';

export default async function NewProductionPage() {
  const { profile } = await requireActor({ permission: "production.manage" });
  const suggestion=await productionSuggestion();
  return <AdminShell profile={profile}><PageHeading eyebrow="Producción" title="Registrar elaboración" />
    <section className="commerce-form-card">{suggestion.error?<p role="alert" className="access-error">{suggestion.error}</p>:<ProductionForm defaults={suggestion.defaults}/>}</section></AdminShell>;
}
