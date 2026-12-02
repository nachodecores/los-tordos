import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { listingParams } from "@/lib/commercial/search.mjs";
import { PageHeading, LoadError } from "@/components/commercial/CommercePage";
import ProductionTable from "@/components/production/ProductionTable";
import { Pagination } from "@/components/commercial/ListingControls";

export default async function ProductionPage({ searchParams }) {
  const { profile, supabase } = await requireActor({ permission: "production.manage" });
  const params = await searchParams;
  const { page, from, to } = listingParams(params);
  const { data, error, count } = await supabase.from("production_batches").select("*", { count: "exact" }).is("deleted_at", null).order("elaboration_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, to);
  if (error) return <LoadError profile={profile} error={error} />;
  return <AdminShell profile={profile}>
    <PageHeading eyebrow="Producción" title="Elaboraciones" description="Planilla diaria de leche y hormas elaboradas." />
    <ProductionTable key={page} batches={data} />
    <Pagination base="/admin/production" page={page} count={count} q="" />
  </AdminShell>;
}
