import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { listingParams } from "@/lib/commercial/search.mjs";
import { PageHeading, LoadError } from "@/components/commercial/CommercePage";
import ProductTable from "@/components/commercial/ProductTable";
import { Pagination } from "@/components/commercial/ListingControls";

export default async function ProductsPage({ searchParams }) {
  const { profile, supabase } = await requireActor({ permission: "catalog.manage" });
  const params = await searchParams;
  const { page, from, to } = listingParams(params);
  const query = supabase.from("commercial_products").select("id,sku,name,nominal_weight_grams,price_per_kg,unit_price,version", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(from, to);
  const { data, error, count } = await query;
  if (error) return <LoadError profile={profile} error={error} />;
  return <AdminShell profile={profile}>
    <PageHeading eyebrow="Catálogo" title="Productos" description="Presentaciones y precios de venta." />
    <ProductTable key={page} products={data} />
    <Pagination base="/admin/products" page={page} q="" count={count} />
  </AdminShell>;
}
