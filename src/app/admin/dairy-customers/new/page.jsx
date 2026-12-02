import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import DairyCustomerForm from "@/components/production/DairyCustomerForm";
import { PageHeading } from "@/components/commercial/CommercePage";

export default async function NewDairyCustomerPage() {
  const { profile } = await requireActor({ permission: "dairy_customers.manage" });
  return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title="Crear cliente por mayor" />
    <section className="commerce-form-card"><DairyCustomerForm /></section></AdminShell>;
}
