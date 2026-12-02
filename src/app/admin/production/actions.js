"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { uuid, positiveInteger } from "@/lib/commercial/validation.mjs";
import { productionData } from "@/lib/production/validation.mjs";
import { saveError } from "@/lib/commercial/errors.mjs";

export async function saveProduction(_previous, form) {
  const { supabase } = await requireActor({ permission: "production.manage" });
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
  const { supabase } = await requireActor({ permission: "production.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: productionData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_production_batch", args);
  if (error) return { error: saveError(error), reloadRequired: !error.code };
  const { data: record, error: readError } = await supabase.from("production_batches").select("*").eq("id", id).single();
  if (readError) return { error: "La elaboración se guardó, pero no pudimos actualizar la fila. Recargá antes de editarla nuevamente.", reloadRequired: true };
  return { record };
}
export async function deleteProductionRow(id, version) {
  const { supabase } = await requireActor({ permission: "production.manage" });
  let args;
  try { args = { p_id: uuid(id, true), p_version: positiveInteger(version, true) }; }
  catch (error) { return { error: error.message }; }
  const { error } = await supabase.rpc("delete_production_batch", args);
  return error ? { error: saveError(error) } : { success: true };
}
