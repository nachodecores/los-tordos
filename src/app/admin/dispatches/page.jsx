import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import {loadDispatchHistory} from "@/lib/production/dispatch-history.mjs";
import {PageHeading,LoadError} from "@/components/commercial/CommercePage";
import DispatchTable from "@/components/production/DispatchTable";
export default async function DispatchesPage(){
 const {profile,supabase}=await requireActor({permission:"production.manage"});
 const {data,error}=await loadDispatchHistory(supabase);
 if(error)return <LoadError profile={profile} error={error}/>;
 const {data:customers,error:customerError}=await supabase.from("dairy_customers").select("id,name").order("name");
 if(customerError)return <LoadError profile={profile} error={customerError}/>;
 return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title="Despachos"/>
  <DispatchTable dispatches={data} customers={customers}/>
 </AdminShell>;
}
