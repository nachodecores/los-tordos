import {PORTIONING_ENABLED} from "@/lib/production/features.mjs";
import { formatDate, formatDateOnly, formatKg } from "@/lib/commercial/format.mjs";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { uuid } from "@/lib/commercial/validation.mjs";
import { PageHeading,LoadError } from "@/components/commercial/CommercePage";
import DispatchForm from "@/components/production/DispatchForm";
import { DESTINATIONS } from "@/lib/production/dispatch-validation.mjs";
export default async function DispatchPage({params}){
 const {profile,supabase}=await requireActor({permission:"production.manage"});const {id}=await params;try{uuid(id,true);}catch{notFound();}
 const {data:dispatch,error}=await supabase.from("dairy_dispatches").select("*").eq("id",id).maybeSingle();if(error)return <LoadError profile={profile} error={error}/>;if(!dispatch)notFound();
 const {data:customers,error:customerError}=await supabase.from("dairy_customers").select("id,name,active").order("name");if(customerError)return <LoadError profile={profile} error={customerError}/>;
 const {data:events,error:historyError}=await supabase.from("dairy_dispatch_events").select("id,occurred_at,before_data,after_data,staff_profiles(name)").eq("dispatch_id",id).order("id",{ascending:false});if(historyError)return <LoadError profile={profile} error={historyError}/>;
 return <AdminShell profile={profile}><PageHeading eyebrow="Quesería" title={dispatch.deleted_at?"Despacho eliminado":"Editar despacho"}/>{dispatch.deleted_at?<p role="status">Este registro fue retirado de la planilla. Se conserva su historial.</p>:<section className="commerce-form-card"><DispatchForm key={dispatch.version} dispatch={dispatch} customers={customers.filter(customer=>customer.active||customer.id===dispatch.customer_id)} requestKey={randomUUID()}/></section>}
 <section><h2>Historial de cambios</h2>{events.map(event=><details key={event.id}><summary>{event.before_data?"Corrección":"Registro"} · {formatDate(event.occurred_at)} · {event.staff_profiles?.name??"Administrador"}</summary>{[["Antes",event.before_data],["Después",event.after_data]].filter(([,value])=>value).map(([label,value])=><p key={label}>{label}: {formatDateOnly(value.dispatch_date)} · {DESTINATIONS[value.destination]} {value.customer_name??""} · Provo: {value.provolone_count} hormas / {formatKg(value.provolone_kg)} kg · Parme: {value.parmesan_count} hormas / {formatKg(value.parmesan_kg)} kg{PORTIONING_ENABLED&&<> · Fraccionado: {value.portion_count} paquetes / {formatKg(value.portion_kg)} kg.</>}</p>)}</details>)}</section></AdminShell>;
}
