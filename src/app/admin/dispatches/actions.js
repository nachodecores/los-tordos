"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { uuid, positiveInteger } from "@/lib/commercial/validation.mjs";
import { dispatchData } from "@/lib/production/dispatch-validation.mjs";
import { historyCursor } from "@/lib/production/dispatch-history.mjs";
import { saveError } from "@/lib/commercial/errors.mjs";
import {dairyStockWarning} from '@/lib/production/stock-warning';
import {loadDispatchPage} from '@/lib/production/dispatch-page.mjs';
import {withDispatchWeightChanges} from '@/lib/production/dispatch-weight-changes.mjs';
export async function loadDispatchDate(date=null){
 const {supabase}=await requireActor({permission:'dispatches.read'});
 if(date!==null&&!historyCursor(date))return {error:'La fecha del despacho no es válida.'};
 const result=await loadDispatchPage(supabase,date);
 return result.error?{error:'No pudimos cargar el despacho. Volvé a intentar.'}:result;
}
export async function saveDispatch(_previous,form){
 const {supabase}=await requireActor({permission:"dispatches.create"});let args;
 try{args={p_id:uuid(form.get("id")),p_version:positiveInteger(form.get("version")),p_key:uuid(form.get("request_key"),true),p_data:dispatchData(form)};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc("save_dairy_dispatch_with_delivery",{...args,p_delivered:form.has("delivered_present")?form.get("delivered")==="on":null});
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 revalidatePath("/admin/dispatches");revalidatePath(`/admin/dispatches/${id}`);redirect("/admin/dispatches?saved=1");
}
export async function saveDispatchRow(form){
 const {supabase,profile}=await requireActor({permission:"dispatches.edit"});let args;
 try{args={p_id:uuid(form.get("id")),p_version:positiveInteger(form.get("version")),p_key:uuid(form.get("request_key"),true),p_data:dispatchData(form)};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc("save_dairy_dispatch_with_delivery",{...args,p_delivered:form.has("delivered_present")?form.get("delivered")==="on":null});
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 const {data:record,error:readError}=await supabase.from("dairy_dispatches").select("*").eq("id",id).single();
 if(readError)return {error:"El despacho se guardó, pero no pudimos actualizar la fila. Recargá antes de editarlo nuevamente.",reloadRequired:true};
 const annotated=await withDispatchWeightChanges(supabase,[record]);
 return {record:annotated.rows[0],weightHistoryUnavailable:Boolean(annotated.error),stockWarning:profile.roles.includes("admin")?await dairyStockWarning(supabase):null};
}
export async function deleteDispatch(date,expected){
 const {supabase}=await requireActor({permission:"production.manage"});
 const normalized=historyCursor(date);
 if(!normalized||!Array.isArray(expected))return {error:"No pudimos identificar el despacho."};
 const {error}=await supabase.rpc("delete_dairy_dispatch",{p_date:normalized,p_expected:expected});
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 return {success:true,stockWarning:await dairyStockWarning(supabase)};
}
export async function deleteDispatchRow(id,version){
 const {supabase}=await requireActor({permission:"production.manage"});let args;
 try{args={p_id:uuid(id,true),p_version:positiveInteger(version,true)};}catch(error){return {error:error.message};}
 const {error}=await supabase.rpc("delete_dairy_dispatch_row",args);
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 return {success:true,stockWarning:await dairyStockWarning(supabase)};
}

export async function saveDispatchDelivery(form){
 const {supabase}=await requireActor({permission:"dispatches.deliver"});let args;
 try{args={p_id:uuid(form.get("id"),true),p_version:positiveInteger(form.get("version"),true),p_delivered:form.get("delivered")==="on"};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc("set_dairy_dispatch_delivery",args);
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 const {data:record,error:readError}=await supabase.from("dairy_dispatches").select("*").eq("id",id).single();
 if(readError)return {error:"La entrega se guardó. Recargá para ver el estado actualizado.",reloadRequired:true};
 revalidatePath("/admin/dispatches");
 const annotated=await withDispatchWeightChanges(supabase,[record]);
 return {record:annotated.rows[0],weightHistoryUnavailable:Boolean(annotated.error)};
}
