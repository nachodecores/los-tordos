"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {requireActor} from "@/lib/auth/access";
import {stockData} from "@/lib/stock/validation.mjs";
import {saveError} from "@/lib/commercial/errors.mjs";
import {SELLER_STOCK_WRITES_ENABLED} from '@/lib/admin/features.mjs';
import {uuid,positiveInteger,text} from '@/lib/commercial/validation.mjs';
export async function receiveSellerStock(form){
 const {supabase}=await requireActor({permission:'stock.manage'});
 let args;
 try{
  const items=JSON.parse(String(form.get('items')??''));
  if(!Array.isArray(items)||items.length<1||items.length>100)throw new Error('Seleccioná las unidades que entregás.');
  args={p_key:uuid(form.get('request_key'),true),p_seller:uuid(form.get('seller_id'),true),p_items:items.map(item=>({product_id:uuid(item.product_id,true),quantity:positiveInteger(item.quantity,true)})),p_reason:text(form.get('reason'),'las observaciones',950,false)};
 }catch(error){return {error:error.message};}
 const {data,error}=await supabase.rpc('receive_seller_stock',args);
 if(error)return {error:error.message==='Active courier required'?'Las entregas requieren un vendedor activo.':error.message==='Request key already used'?'Esta entrega ya se registró con otros datos. Cerrá y volvé a abrir el detalle.':saveError(error)};
 revalidatePath('/admin/stock');revalidatePath('/admin/dashboard');revalidatePath(`/admin/stock/${args.p_seller}`);
 return {receipt:data};
}
export async function stockHistory(sellerId,page=1){
 const {supabase}=await requireActor({permission:'stock.manage'});
 let id;
 try{id=uuid(sellerId);}catch{return {error:'Vendedor inválido.'};}
 if(!id||!Number.isInteger(page)||page<1||page>100000)return {error:'Solicitud inválida.'};
 const {data,error}=await supabase.rpc('commercial_stock_history',{p_courier_id:id,p_page:page});
 if(error)return {error:'No pudimos cargar el historial de este vendedor.'};
 return {rows:data??[]};
}
export async function recordStock(_previous,form){
 if(!SELLER_STOCK_WRITES_ENABLED)return {error:'Las asignaciones están en transición al modelo de vendedores. El historial se conserva.'};
 const {supabase}=await requireActor({permission:"stock.manage"});
 let args;
 try{args=stockData(form);}catch(error){return {error:error.message};}
 const {error}=await supabase.rpc("record_commercial_stock",args);
 if(error){
  const known={"Stock committed to reservations":"Ese saldo es menor que los paquetes comprometidos en reservas. Revisá las reservas antes de corregir el stock.","Balance unchanged":"El saldo indicado es igual al actual. No hay una corrección para registrar.",
   "Active courier required":"Las entradas requieren un repartidor activo con permiso de reparto.",
   "Request key already used":"Esta operación ya fue utilizada. Recargá la página para registrar otro movimiento."};
  return {error:known[error.message]||saveError(error)};
 }
 revalidatePath("/admin/stock");
 const detailPath=`/admin/stock/${args.p_courier_id}`;
 if(form.get('return_to')===detailPath){revalidatePath(detailPath);redirect(detailPath);}
 redirect("/admin/stock?saved=1");
}
