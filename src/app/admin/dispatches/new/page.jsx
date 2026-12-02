import { randomUUID } from "node:crypto";
import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { PageHeading,LoadError } from "@/components/commercial/CommercePage";
import DispatchForm from "@/components/production/DispatchForm";
export default async function NewDispatchPage(){
 const {profile,supabase}=await requireActor({permission:"production.manage"});
 const {data:customers,error}=await supabase.from("dairy_customers").select("id,name,active").eq("active",true).order("name");
 if(error)return <LoadError profile={profile} error={error}/>;
 return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title="Registrar despacho"/><section className="commerce-form-card"><DispatchForm customers={customers} requestKey={randomUUID()}/></section></AdminShell>;
}
