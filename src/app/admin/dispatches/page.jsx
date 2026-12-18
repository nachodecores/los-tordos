import {hasPermission} from "@/lib/auth/permissions.mjs";
import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import {loadDispatchPage} from "@/lib/production/dispatch-page.mjs";
import {LoadError} from "@/components/commercial/CommercePage";
import DispatchTable from "@/components/production/DispatchTable";
export default async function DispatchesPage(){
 const {profile,supabase}=await requireActor({permission:"dispatches.read"});
 const {data,error}=await loadDispatchPage(supabase);
 if(error)return <LoadError profile={profile} error={error}/>;
 const canCreate=hasPermission(profile.roles,"dispatches.create"),canManage=hasPermission(profile.roles,"production.manage"),canEdit=hasPermission(profile.roles,"dispatches.edit"),canDeliver=hasPermission(profile.roles,"dispatches.deliver");
 const {data:customers,error:customerError}=await supabase.rpc("dispatch_customer_options");
 if(customerError)return <LoadError profile={profile} error={customerError}/>;
 return <AdminShell profile={profile} showStock>
  <DispatchTable initialPage={data} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canManage={canManage} canCreate={canCreate}/>
 </AdminShell>;
}
