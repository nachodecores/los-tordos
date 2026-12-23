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
 const {supabase,profile}=await requireActor({permission:'dispatches.read'});
 if(date!==null&&!historyCursor(date))return {error:'La fecha del despacho no es válida.'};
 const result=await loadDispatchPage(supabase,date,{admin:profile.roles.includes('admin'),collections:profile.roles.includes('cobranzas')&&!profile.roles.includes('admin')});
 return result.error?{error:'No pudimos cargar el despacho. Volvé a intentar.'}:result;
}
export async function saveDispatch(_previous,form){
 if(!form.get('id')){
  const result=await saveDispatchRow(form);
  if(result.error)return result;
  redirect('/admin/dispatches');
 }
 const {supabase,profile}=await requireActor({permission:"dispatches.create"});let args;
 try{args={p_id:uuid(form.get("id")),p_version:positiveInteger(form.get("version")),p_key:uuid(form.get("request_key"),true),p_data:dispatchData(form)};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc("save_dairy_dispatch_in_view",{...args,p_view:profile.roles[0],p_delivered:form.has("delivered_present")?form.get("delivered")==="on":null});
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 revalidatePath("/admin/dispatches");revalidatePath(`/admin/dispatches/${id}`);redirect("/admin/dispatches?saved=1");
}
export async function saveDispatchRow(form){
 const {supabase,profile}=await requireActor({permission:"dispatches.edit"});let args;
 if(form.get('preparation')==='1'||!form.get('id')){
  if(!profile.roles.includes('admin'))return {error:'Solo Administración puede preparar pedidos.'};
  try{
   const data=dispatchData(form,{allowEmpty:true});
   const {dispatch_date:_date,destination:_destination,customer_id:_customer,...quantities}=data;
   const id=uuid(form.get('id')||form.get('request_key'),true);
   const {error}=form.get('id')?await supabase.rpc('save_dispatch_order_preparation',{p_id:id,p_version:positiveInteger(form.get('version'),true),p_data:quantities}):await supabase.rpc('add_dispatch_order_preparation',{p_key:id,p_date:_date,p_customer:_customer,p_destination:_destination,p_data:quantities});
   if(error)return {error:saveError(error)};
   const result=await supabase.rpc('dispatch_order_preparation_page',{p_date:data.dispatch_date});
   if(result.error)return {error:'Se guardó el pedido. Recargá la página.',reloadRequired:true};
   const record=result.data.rows.find(row=>row.id===id);
   return record?{record}:{error:'El pedido cambió después de guardarlo. Recargá la página.',reloadRequired:true};
  }catch(error){return {error:error.message};}
 }
 try{args={p_id:uuid(form.get("id")),p_version:positiveInteger(form.get("version")),p_key:uuid(form.get("request_key"),true),p_data:dispatchData(form)};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc("save_dairy_dispatch_in_view",{...args,p_view:profile.roles[0],p_delivered:form.has("delivered_present")?form.get("delivered")==="on":null});
 if(error)return {error:saveError(error)};
 revalidatePath("/admin/dashboard");
 revalidatePath("/admin/results");
 revalidatePath("/admin/stocks");
 const {data:record,error:readError}=await supabase.from("dairy_dispatches").select("*").eq("id",id).single();
 if(readError)return {error:"El despacho se guardó, pero no pudimos actualizar la fila. Recargá antes de editarlo nuevamente.",reloadRequired:true};
 const annotated=await withDispatchWeightChanges(supabase,[record]);
 return {record:annotated.rows[0],weightHistoryUnavailable:Boolean(annotated.error),stockWarning:profile.roles.includes("admin")?await dairyStockWarning(supabase):null};
}
export async function deleteDispatch(date,expected,preparations=[]){
 const {supabase}=await requireActor({permission:"production.manage"});
 const normalized=historyCursor(date);
 if(!normalized||!Array.isArray(expected))return {error:"No pudimos identificar el despacho."};
 const {error}=await supabase.rpc("delete_dispatch_order_list",{p_date:normalized,p_expected:expected,p_preparations:preparations});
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
 const {supabase,profile}=await requireActor({permission:"dispatches.deliver"});let args;
 if(!profile.roles.includes('logistica'))return {error:'Solo Logística puede marcar entregas.'};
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

export async function createDispatchOrderList(date){
 const {supabase}=await requireActor({permission:'production.manage'});
 if(!historyCursor(date))return {error:'Ingresá una fecha válida.'};
 const {error}=await supabase.rpc('create_dispatch_order_list',{p_date:date});
 if(error?.message==='Date already exists')return {error:'Ya existe una lista de pedidos activa para esa fecha.'};
 if(error)return {error:saveError(error)};
 revalidatePath('/admin/dispatches');
 return loadDispatchDate(date);
}
export async function confirmDispatchOrder(id,version){
 const {supabase}=await requireActor({permission:'production.manage'});
 try{
  const {data:dispatchId,error}=await supabase.rpc('confirm_dispatch_order_preparation',{p_id:uuid(id,true),p_version:positiveInteger(version,true)});
  if(error)return {error:saveError(error)};
  for(const path of ['/admin/dispatches','/admin/results','/admin/dashboard'])revalidatePath(path);
  if(!dispatchId)return {removed:true};
  const {data:record,error:readError}=await supabase.from('dairy_dispatches').select('*').eq('id',dispatchId).single();
  if(readError)return {error:'Se confirmó el pedido. Recargá la página.',reloadRequired:true};
  return {record};
 }catch(error){return {error:error.message};}
}

export async function saveDispatchCollection(form){
 const {supabase,profile}=await requireActor({permission:'collections.manage'});
 if(!profile.roles.includes('cobranzas'))return {error:'Solo Cobranzas puede marcar cobros desde esta vista.'};
 let args;
 try{args={p_id:uuid(form.get('id'),true),p_version:positiveInteger(form.get('version'),true),p_collected:form.get('collected')==='on'};}catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc('set_dairy_dispatch_collection',args);
 if(error)return {error:saveError(error)};
 revalidatePath('/admin/dispatches');
 const {data:record,error:readError}=await supabase.from('dairy_dispatches').select('*').eq('id',id).single();
 if(readError)return {error:'Se guardó el cobro. Recargá la página para verlo.',reloadRequired:true};
 const annotated=await withDispatchWeightChanges(supabase,[record]);
 return {record:annotated.rows[0]};
}

export async function unconfirmDispatchOrder(id,version,date){
 const {supabase}=await requireActor({permission:'production.manage'});
 try{
  if(!historyCursor(date))return {error:'La fecha del pedido no es válida.'};
  const {data:preparationId,error}=await supabase.rpc('unconfirm_dispatch_order',{p_id:uuid(id,true),p_version:positiveInteger(version,true)});
  if(error?.message==='Delivered or collected order')return {error:'Primero hay que desmarcar el cobro y la entrega para devolver este pedido a preparación.'};
  if(error)return {error:saveError(error)};
  for(const path of ['/admin/dispatches','/admin/results','/admin/dashboard'])revalidatePath(path);
  const result=await supabase.rpc('dispatch_order_preparation_page',{p_date:date});
  const record=result.data?.rows?.find(row=>row.id===preparationId);
  return record?{record}:{error:'Se desconfirmó el pedido. Recargá la página para verlo.',reloadRequired:true};
 }catch(error){return {error:error.message};}
}
