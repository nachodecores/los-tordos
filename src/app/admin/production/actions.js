"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { uuid, positiveInteger } from "@/lib/commercial/validation.mjs";
import { productionData } from "@/lib/production/validation.mjs";
import { saveError } from "@/lib/commercial/errors.mjs";
import {standardProduction,nextProductionDate} from '@/lib/production/defaults.mjs';
import {dairyStockWarning} from '@/lib/production/stock-warning';

export async function productionSuggestion(){
 const {supabase}=await requireActor({permission:'production.edit'});
 const {data,error}=await supabase.from('production_batches').select('elaboration_date').is('deleted_at',null).order('elaboration_date',{ascending:false}).limit(1).maybeSingle();
 if(error)return {error:'No pudimos consultar la última elaboración. Volvé a intentar.'};
 const date=nextProductionDate(data?.elaboration_date);
 const configured=await supabase.rpc('get_production_defaults',{p_date:date});
 if(configured.error)return {error:'No pudimos cargar los valores por defecto. Revisá que esté aplicada la migración de configuración de elaboraciones.'};
 return {defaults:{...standardProduction(date),provolone_count:String(configured.data.provolone_count),parmesan_count:String(configured.data.parmesan_count)}};
}

export async function saveProductionDefaults(values){
 const {supabase}=await requireActor({permission:'production.manage'});
 if(!values||!/^\d{4}-\d{2}-\d{2}$/.test(values.date)||!Number.isInteger(values.version)||values.version<1)return {error:'Recargá los valores por defecto antes de guardarlos.'};
 const counts=[values.provolone,values.parmesan].map(value=>/^\d{1,10}$/.test(String(value))?Number(value):NaN);
 if(counts.some(value=>!Number.isInteger(value)||value<0||value>2147483647)||counts.every(value=>value===0))return {error:'Ingresá cantidades enteras desde cero, con al menos una horma.'};
 const {data,error}=await supabase.rpc('save_production_defaults',{p_provolone:counts[0],p_parmesan:counts[1],p_date:values.date,p_version:values.version});
 if(error)return {error:saveError(error)};
 revalidatePath('/admin/production');
 return {data};
}

export async function saveProduction(_previous, form) {
  const { supabase } = await requireActor({ permission: "production.edit" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: productionData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_production_batch", args);
  if (error) return { error: saveError(error) };
  revalidatePath("/admin/production");
  revalidatePath(`/admin/production/${id}`);
  redirect("/admin/production?saved=1");
}

export async function saveProductionRow(form) {
  const { supabase,profile } = await requireActor({ permission: "production.edit" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: productionData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_production_batch", args);
  if (error) return { error: saveError(error), reloadRequired: !error.code };
  const { data: record, error: readError } = await supabase.from("production_batches").select("*").eq("id", id).single();
  if (readError) return { error: "La elaboración se guardó, pero no pudimos actualizar la fila. Recargá antes de editarla nuevamente.", reloadRequired: true };
  return { record, stockWarning:profile.roles.includes("admin")?await dairyStockWarning(supabase):null };
}
export async function deleteProductionRow(id, version) {
  const { supabase,profile } = await requireActor({ permission: "production.manage" });
  let args;
  try { args = { p_id: uuid(id, true), p_version: positiveInteger(version, true) }; }
  catch (error) { return { error: error.message }; }
  const { error } = await supabase.rpc("delete_production_batch", args);
  return error ? { error: saveError(error) } : { success: true,stockWarning:profile.roles.includes("admin")?await dairyStockWarning(supabase):null };
}
