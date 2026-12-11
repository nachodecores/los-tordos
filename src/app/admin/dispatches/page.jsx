import {hasPermission} from "@/lib/auth/permissions.mjs";
import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import {loadDispatchHistory} from "@/lib/production/dispatch-history.mjs";
import {LoadError} from "@/components/commercial/CommercePage";
import DispatchTable from "@/components/production/DispatchTable";
import DispatchHistoryChart from '@/components/production/DispatchHistoryChart';
export default async function DispatchesPage(){
 const {profile,supabase}=await requireActor({permission:"dispatches.read"});
 const {data,error}=await loadDispatchHistory(supabase);
 if(error)return <LoadError profile={profile} error={error}/>;
 const canCreate=hasPermission(profile.roles,"dispatches.create"),canManage=hasPermission(profile.roles,"production.manage"),canEdit=hasPermission(profile.roles,"dispatches.edit"),canDeliver=hasPermission(profile.roles,"dispatches.deliver");
 const {data:customers,error:customerError}=await supabase.rpc("dispatch_customer_options");
 if(customerError)return <LoadError profile={profile} error={customerError}/>;
 const [weekly,monthly]=await Promise.all([supabase.rpc('commercial_dashboard_weekly_all_dispatches'),supabase.rpc('commercial_dashboard_monthly_all_dispatches')]);
 return <AdminShell profile={profile}>
  <DispatchTable dispatches={data} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canManage={canManage} canCreate={canCreate}/>
  <DispatchHistoryChart rows={weekly.data??[]} monthlyRows={monthly.data??[]} weeklyError={Boolean(weekly.error)} monthlyError={Boolean(monthly.error)}/>
 </AdminShell>;
}
