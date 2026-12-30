import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { listingParams } from "@/lib/commercial/search.mjs";
import { LoadError } from "@/components/commercial/CommercePage";
import CustomerTable from "@/components/commercial/CustomerTable";
import { Pagination } from "@/components/commercial/ListingControls";
import { notFound } from "next/navigation";
import { SELLER_CUSTOMERS_ENABLED } from "@/lib/admin/features.mjs";
import {hasPermission} from '@/lib/auth/permissions.mjs';
export default async function CustomersPage({ searchParams }) {
  if (!SELLER_CUSTOMERS_ENABLED) notFound();
  const { profile, supabase } = await requireActor({ permission: "seller_clients.read" });
  const { q, page, from, to } = listingParams(await searchParams);
  let query = supabase.from("commercial_customers").select("id,name,phone,created_by,version,commercial_addresses(address_text,notes,version)", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(from, to);
  if(q)query=/^[+0-9\s()-]+$/.test(q)?query.ilike('phone',`%${q.replace(/[\s()-]/g,'')}%`):query.ilike('name',`%${q}%`);
  const [listing,authorResult]=await Promise.all([query,supabase.rpc('seller_customer_authors')]);
  const {data,error,count}=listing;
  if (error) return <LoadError profile={profile} error={error} />;
  const {data:authors,error:authorsError}=authorResult;
  if(authorsError)return <LoadError profile={profile} error={authorsError}/>;
  const {data:balances,error:balanceError}=await supabase.rpc('customer_sale_balances',{p_customers:data.map(row=>row.id)});
  if(balanceError)return <LoadError profile={profile} error={balanceError}/>;
  return <AdminShell profile={profile}>
    <CustomerTable listingKey={`${q}:${page}`} initialQuery={q} customers={data} searching={Boolean(q)} authors={authors} currentUser={{id:profile.id,name:profile.name}} initialBalances={balances} canManage={hasPermission(profile.roles,'seller_clients.manage')} canCollect={hasPermission(profile.roles,'collections.manage')}/>
    <Pagination base="/admin/customers" page={page} q={q} count={count} />
  </AdminShell>;
}
