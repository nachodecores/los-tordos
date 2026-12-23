import {randomUUID} from "node:crypto";
import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import {hasPermission} from "@/lib/auth/permissions.mjs";
import {PageHeading,LoadError,SavedNotice,EmptyState} from "@/components/commercial/CommercePage";

import StockBalancesTable from "@/components/stock/StockBalancesTable";
import {SELLER_STOCK_WRITES_ENABLED} from '@/lib/admin/features.mjs';

export default async function StockPage({searchParams}){
 const {profile,supabase}=await requireActor({permission:"stock.read"});
 const manage=hasPermission(profile.roles,"stock.manage"),query=await searchParams;
 const results=await Promise.all([
  supabase.rpc("commercial_stock_balances"),
  manage?supabase.from("staff_profiles").select("id,name,active,roles").order("name"):Promise.resolve({data:[]}),
  manage?supabase.from("commercial_products").select("id,name,sku").order("name"):Promise.resolve({data:[]})
 ]);
 const failed=results.find(r=>r.error);if(failed)return <LoadError profile={profile} error={failed.error}/>;
 const [accounts,staff,products]=results.map(r=>r.data);
 const couriers=staff.filter(p=>(p.active&&p.roles.includes("reparto"))||accounts.some(a=>a.courier_id===p.id));
 const requestKey=randomUUID();
 return <AdminShell profile={profile}><div className="sellers-inventory-heading"><PageHeading title="Vendedores e Inventarios"/></div>
 <SavedNotice saved={query.saved==="1"}/>
 <section className="commerce-section">
 {!couriers.length&&manage?<EmptyState>Primero habilitá un usuario con el rol Vendedor desde Usuarios.</EmptyState>:<StockBalancesTable key={requestKey} requestKey={requestKey} canManage={manage&&SELLER_STOCK_WRITES_ENABLED} accounts={accounts} couriers={manage?couriers:[]} products={products}/>}
 </section> </AdminShell>;
}
