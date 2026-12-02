import AdminShell from "@/components/admin/AdminShell";
import {requireActor} from "@/lib/auth/access";
import Link from "next/link";
import {historyCursor,loadDispatchHistory} from "@/lib/production/dispatch-history.mjs";
import {PageHeading,LoadError} from "@/components/commercial/CommercePage";
import DispatchTable from "@/components/production/DispatchTable";
export default async function DispatchesPage({searchParams}){
 const {profile,supabase}=await requireActor({permission:"production.manage"});const before=historyCursor((await searchParams).before);
 const {data,error,nextBefore}=await loadDispatchHistory(supabase,before);
 if(error)return <LoadError profile={profile} error={error}/>;
 const {data:customers,error:customerError}=await supabase.from("dairy_customers").select("id,name,active").order("name");
 if(customerError)return <LoadError profile={profile} error={customerError}/>;
 return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title="Despachos"/>
  <DispatchTable key={before??"latest"} dispatches={data} customers={customers}/>
  <nav className="commerce-pagination" aria-label="Histórico de despachos">{before&&<Link href="/admin/dispatches">Más recientes</Link>}{nextBefore&&<Link href={`/admin/dispatches?before=${nextBefore}`}>Despachos anteriores</Link>}</nav>
 </AdminShell>;
}
