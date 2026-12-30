import {hasPermission} from "@/lib/auth/permissions.mjs";
import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import {loadDispatchPage} from "@/lib/production/dispatch-page.mjs";
import {LoadError} from "@/components/commercial/CommercePage";
import DispatchTable from "@/components/production/DispatchTable";
export default async function DispatchesPage(){
 const {profile,supabase}=await requireActor({permission:"dispatches.read"});
 const admin=profile.roles.includes('admin'),collections=profile.roles.includes('cobranzas')&&!admin;
 const canCreate=admin,canManage=hasPermission(profile.roles,"production.manage"),canEdit=hasPermission(profile.roles,"dispatches.edit"),canDeliver=profile.roles.includes('logistica');
 const [pageResult,customerResult,priceResult]=await Promise.all([
  loadDispatchPage(supabase,null,{admin,collections}),
  collections?supabase.rpc('dispatch_collection_customer_prices'):canEdit||canCreate?supabase.rpc('dispatch_customer_options'):Promise.resolve({data:[]}),
  admin?supabase.from('dairy_customer_prices').select('customer_id,provolone_price_per_kg,parmesan_price_per_kg,portion_price_per_package'):Promise.resolve({data:[]}),
 ]);
 const {data,error}=pageResult;
 if(error)return <LoadError profile={profile} error={error}/>;
 const {data:customers,error:customerError}=customerResult;
 if(customerError)return <LoadError profile={profile} error={customerError}/>;
 let customerOptions=customers;
 if(admin){
  const {data:prices,error:priceError}=priceResult;
  if(priceError)return <LoadError profile={profile} error={priceError}/>;
  const byCustomer=new Map(prices.map(price=>[price.customer_id,price]));
  customerOptions=customers.map(customer=>({...customer,prices:byCustomer.get(customer.id)??{}}));
 }
 return <AdminShell profile={profile} showStock>
  <DispatchTable initialPage={data} customers={customerOptions} canEdit={canEdit} canDeliver={canDeliver} canCollect={collections} canManage={canManage} canCreate={canCreate}/>
 </AdminShell>;
}
