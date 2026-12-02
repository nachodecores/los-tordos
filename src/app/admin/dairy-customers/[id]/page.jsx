import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { uuid } from "@/lib/commercial/validation.mjs";
import DairyCustomerForm from "@/components/production/DairyCustomerForm";
import { PageHeading, LoadError, SavedNotice } from "@/components/commercial/CommercePage";

export default async function DairyCustomerPage({ params, searchParams }) {
  const { profile, supabase } = await requireActor({ permission: "dairy_customers.manage" });
  const { id } = await params;
  try { uuid(id, true); } catch { notFound(); }
  const { data: customer, error } = await supabase.from("dairy_customer_profiles").select("*").eq("id", id).maybeSingle();
  if (error) return <LoadError profile={profile} error={error} />;
  if (!customer) notFound();
  const query = await searchParams;
  return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title={customer.name} description="Perfil y precios de venta. Solo administración." />
    <SavedNotice saved={query.saved === "1"} />
    <section className="commerce-form-card"><DairyCustomerForm key={customer.version} customer={customer} /></section></AdminShell>;
}
