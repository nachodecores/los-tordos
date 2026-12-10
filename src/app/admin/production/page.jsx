import {hasPermission} from '@/lib/auth/permissions.mjs';
import Image from "next/image";
import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { listingParams } from "@/lib/commercial/search.mjs";
import { LoadError } from "@/components/commercial/CommercePage";
import ProductionTable from "@/components/production/ProductionTable";
import { Pagination } from "@/components/commercial/ListingControls";

export default async function ProductionPage({ searchParams }) {
  const { profile, supabase } = await requireActor({ permission: "production.edit" });
  const params = await searchParams;
  const { page, from, to } = listingParams(params);
  const { data, error, count } = await supabase.from("production_batches").select("*", { count: "exact" }).is("deleted_at", null).order("elaboration_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, to);
  if (error) return <LoadError profile={profile} error={error} />;
  return <AdminShell profile={profile}>

    <header className="dashboard-dispatch-banner dispatch-page-banner production-page-banner"><Image src="/images/tachofoto.png" alt="" fill sizes="(max-width: 800px) 100vw, calc(100vw - 238px)" className="dashboard-dispatch-photo dashboard-production-photo"/><h1 className="dashboard-dispatch-title">ELABORACIONES</h1></header>
    <ProductionTable key={page} batches={data} canDelete={hasPermission(profile.roles,"production.manage")} />
    <Pagination base="/admin/production" page={page} count={count} q="" />

  </AdminShell>;
}
