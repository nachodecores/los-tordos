"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { uuid, text, phone, productData, positiveInteger } from "@/lib/commercial/validation.mjs";
import { saveError } from "@/lib/commercial/errors.mjs";
import { SELLER_CUSTOMERS_ENABLED } from "@/lib/admin/features.mjs";

export async function saveProduct(_previous, form) {
  const { supabase } = await requireActor({ permission: "catalog.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: productData(form) }; }
  catch (error) { return { error: error.message }; }
  const { error } = await supabase.rpc("save_commercial_product", args);
  if (error) return { error: saveError(error) };
  revalidatePath("/admin/products");
  redirect("/admin/products?saved=1");
}
export async function saveProductRow(form) {
  const { supabase } = await requireActor({ permission: "catalog.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_data: productData(form) }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_commercial_product", args);
  if (error) return { error: saveError(error), reloadRequired: !error.code };
  const { data: record, error: readError } = await supabase.from("commercial_products").select("id,sku,name,nominal_weight_grams,unit_price,active,version").eq("id", id).single();
  if (readError) return { error: "El producto se guardó, pero no pudimos actualizar la fila. Recargá antes de editarlo nuevamente.", reloadRequired: true };
  return { record };
}
export async function saveCustomerRow(form) {
  if (!SELLER_CUSTOMERS_ENABLED) return { error: "Esta sección está en suspenso." };
  const { supabase } = await requireActor({ permission: "seller_clients.manage" });
  let args;
  try { args = { p_id: uuid(form.get("id")), p_version: positiveInteger(form.get("version")), p_address_version: positiveInteger(form.get("address_version")), p_data: { address_text: text(form.get("address_text"), "la dirección", 500), notes: text(form.get("notes"), "las observaciones", 1000, false), name: text(form.get("name"), "el nombre", 160), phone: phone(form.get("phone")) } }; }
  catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("save_seller_customer", args);
  if (error) return { error: error.code==='23505'?'Ese teléfono ya está registrado. Buscá la ficha existente para evitar duplicar al cliente.':saveError(error), reloadRequired: !error.code };
  const { data: record, error: readError } = await supabase.from("commercial_customers").select("id,name,phone,created_by,version,commercial_addresses(address_text,notes,version)").eq("id", id).single();
  if (readError) return { error: "El cliente se guardó, pero no pudimos actualizar la fila. Recargá antes de editarlo nuevamente.", reloadRequired: true };
  return { record };
}
export async function deleteCustomerRow(id, version) {
  if (!SELLER_CUSTOMERS_ENABLED) return { error: "Esta sección está en suspenso." };
  const {supabase}=await requireActor({permission:'seller_clients.manage'});
  let args;
  try{args={p_id:uuid(id),p_version:positiveInteger(version)};}catch(error){return {error:error.message};}
  const {error}=await supabase.rpc('delete_seller_customer',args);
  if(error)return {error:saveError(error),reloadRequired:!error.code};
  return {success:true};
}
