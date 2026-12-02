"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { uuid, positiveInteger } from "@/lib/commercial/validation.mjs";
import { dairyCustomerData } from "@/lib/production/customer-validation.mjs";
import { saveError } from "@/lib/commercial/errors.mjs";

export async function saveDairyCustomer(_previous, form) {
  const { supabase } = await requireActor({ permission: "dairy_customers.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: dairyCustomerData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_dairy_customer", args);
  if (error) return { error: saveError(error) };
  revalidatePath("/admin/dairy-customers");
  revalidatePath(`/admin/dairy-customers/${id}`);
  redirect(`/admin/dairy-customers/${id}?saved=1`);
}

export async function saveDairyCustomerRow(form) {
  const { supabase } = await requireActor({ permission: "dairy_customers.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: dairyCustomerData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_dairy_customer", args);
  if (error) return { error: saveError(error), reloadRequired: !error.code };
  const { data: record, error: readError } = await supabase.from("dairy_customer_profiles").select("*").eq("id", id).single();
  if (readError) return { error: "El cliente se guardó, pero no pudimos actualizar la fila. Recargá la página antes de editarlo nuevamente.", reloadRequired: true };
  return { record };
}
