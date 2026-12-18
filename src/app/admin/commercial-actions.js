"use server";
import {randomUUID} from 'node:crypto';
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
  const { data: record, error: readError } = await supabase.from("commercial_products").select("id,sku,name,nominal_weight_grams,price_per_kg,unit_price,version").eq("id", id).single();
  if (readError) return { error: "El producto se guardó, pero no pudimos actualizar la fila. Recargá antes de editarlo nuevamente.", reloadRequired: true };
  return { record };
}
export async function saveCustomerRow(form) {
  if (!SELLER_CUSTOMERS_ENABLED) return { error: "Esta sección está en suspenso." };
  const { supabase } = await requireActor({ permission: "seller_clients.manage" });
  let args;
  try {
    const id=uuid(form.get('id'));
    const name=id?text(form.get('name'),'el nombre completo',160):`${text(form.get('first_name'),'el nombre',80)} ${text(form.get('last_name'),'el apellido',79)}`;
    args = { p_id: id, p_version: positiveInteger(form.get("version")), p_address_version: positiveInteger(form.get("address_version")), p_data: { address_text: text(form.get("address_text"), "la dirección", 500), notes: text(form.get("notes"), "las observaciones", 1000, false), name, phone: phone(form.get("phone")) } };
  }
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
  if(error)return {error:error.code==='23514'?'El cliente tiene ventas pendientes de entrega o cobro. No se puede eliminar.':saveError(error),reloadRequired:!error.code};
  return {success:true};
}
export async function saleOptions(includeCustomers=false){
  const {supabase}=await requireActor({permission:'seller_clients.manage'});
  const {data,error}=await supabase.rpc('seller_sale_products');
  if(error)return {error:saveError(error)};
  const customers=[];
  if(includeCustomers){
    for(let offset=0;;offset+=500){
      const {data:page,error:customerError}=await supabase.from('commercial_customers').select('id,name,phone').is('deleted_at',null).order('name').order('id').range(offset,offset+499);
      if(customerError)return {error:saveError(customerError)};
      customers.push(...page);
      if(page.length<500)break;
    }
  }
  return {products:data.filter(product=>! /\btambor\b/i.test(product.name)),customers,key:randomUUID()};
}
export async function registerSale(form){
  const {supabase}=await requireActor({permission:'seller_clients.manage'});
  let args;
  try{
    const kg=String(form.get('total_kg')??'').trim().replace(',','.');
    if(!/^[0-9]{1,9}(\.[0-9]{1,3})?$/.test(kg)||Number(kg)<=0)throw new Error('Revisá los kg totales.');
    args={p_key:uuid(form.get('request_key'),true),p_customer:uuid(form.get('customer_id'),true),p_product:uuid(form.get('product_id'),true),p_product_version:positiveInteger(form.get('product_version'),true),p_count:positiveInteger(form.get('package_count'),true),p_kg:kg};
  }catch(error){return {error:error.message};}
  const {data:id,error}=await supabase.rpc('register_seller_sale',args);
  if(error)return {error:saveError(error),reloadRequired:error.code==='40001'};
  const {data:record,error:readError}=await supabase.from('seller_sales').select('id,number,total_amount,total_kg,package_count').eq('id',id).single();
  if(readError)return {error:'La venta se registró. Recargá antes de cargar otra para evitar duplicarla.',reloadRequired:true};
  return {record};
}
export async function registerPurchase(form){
  const {supabase}=await requireActor({permission:'seller_clients.manage'});
  let args;
  try{
    const items=JSON.parse(String(form.get('items')??''));
    if(!Array.isArray(items)||items.length<1||items.length>100)throw new Error('Seleccioná al menos una unidad.');
    const seen=new Set();
    const validated=items.map(item=>{
      const id=uuid(item.product_id,true);
      if(seen.has(id))throw new Error('Producto repetido.');
      seen.add(id);
      return {product_id:id,version:positiveInteger(item.version,true),quantity:positiveInteger(item.quantity,true)};
    });
    const method=String(form.get('payment_method')??'');
    if(!['transfer','mercadopago'].includes(method))throw new Error('Elegí la forma de pago.');
    if(method==='mercadopago')throw new Error('Falta conectar Mercado Pago para generar el link de pago.');
    args={p_key:uuid(form.get('request_key'),true),p_customer:uuid(form.get('customer_id'),true),p_items:validated,p_method:method};
  }catch(error){return {error:error.message||'Revisá los productos y unidades.'};}
  const {data,error}=await supabase.rpc('register_seller_purchase',args);
  if(error)return {error:saveError(error),reloadRequired:error.code==='40001'};
  revalidatePath('/admin/dashboard');
  revalidatePath('/admin/customers');
  return {record:data};
}
export async function customerBalances(ids){
  const {supabase}=await requireActor({permission:'seller_clients.read'});
  const {data,error}=await supabase.rpc('customer_sale_balances',{p_customers:ids});
  return error?{error:saveError(error)}:{balances:data};
}
export async function customerHistory(id,offset=0,pendingDeliveries=false){
  const {supabase}=await requireActor({permission:'seller_clients.read'});
  try{uuid(id,true);if(!Number.isSafeInteger(offset)||offset<0)throw new Error();}catch{return {error:'Cliente o página no válidos.'};}
  const {data,error}=await supabase.rpc(pendingDeliveries?'customer_pending_deliveries':'customer_sale_history',{p_customer:id,p_offset:offset});
  return error?{error:saveError(error)}:{sales:data};
}
export async function confirmSalePayment(id,reference){
  const {supabase}=await requireActor({permission:'collections.manage'});
  let args;try{args={p_sale:uuid(id,true),p_reference:text(reference,'la referencia del pago',200)};}catch(error){return {error:error.message};}
  const {error}=await supabase.rpc('confirm_seller_sale_payment',args);
  return error?{error:saveError(error)}:{success:true};
}
export async function deliverSale(id){
  const {supabase}=await requireActor({permission:'seller_clients.manage'});
  try{uuid(id,true);}catch(error){return {error:error.message};}
  const {error}=await supabase.rpc('deliver_seller_sale',{p_sale:id});
  if(error)return {error:error.code==='23514'?'No hay stock disponible suficiente del vendedor para esta entrega. Revisá el saldo de stock.':saveError(error)};
  revalidatePath('/admin/stock');
  revalidatePath('/admin/dashboard');
  return {success:true};
}
