import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { listingParams } from "@/lib/commercial/search.mjs";
import { PageHeading, LoadError } from "@/components/commercial/CommercePage";
import DairyCustomerTable from "@/components/production/DairyCustomerTable";
import { Pagination } from "@/components/commercial/ListingControls";

export default async function DairyCustomersPage({ searchParams }) {
  const { profile, supabase } = await requireActor({ permission: "dairy_customers.manage" });
  const { page, from, to } = listingParams(await searchParams);
  const query = supabase.from("dairy_customer_profiles").select("id,name,active,version,provolone_price_per_kg,parmesan_price_per_kg,portion_price_per_package", { count: "exact" }).order("name").order("id").range(from, to);
  const { data, error, count } = await query;
  if (error) return <LoadError profile={profile} error={error} />;
  return <AdminShell profile={profile}>
    <PageHeading eyebrow="Quesería" title="Clientes por mayor" description="Clientes de hormas y fraccionados." />
    <DairyCustomerTable key={page} customers={data} />
    <Pagination base="/admin/dairy-customers" page={page} q="" count={count} />
  </AdminShell>;
}
