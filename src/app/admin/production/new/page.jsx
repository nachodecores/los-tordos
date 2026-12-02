import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import ProductionForm from "@/components/production/ProductionForm";
import { PageHeading } from "@/components/commercial/CommercePage";

export default async function NewProductionPage() {
  const { profile } = await requireActor({ permission: "production.manage" });
  return <AdminShell profile={profile}><PageHeading eyebrow="Producción" title="Registrar elaboración" />
    <section className="commerce-form-card"><ProductionForm /></section></AdminShell>;
}
