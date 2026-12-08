"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {requireActor} from "@/lib/auth/access";
import {stockData} from "@/lib/stock/validation.mjs";
import {saveError} from "@/lib/commercial/errors.mjs";
import {SELLER_STOCK_WRITES_ENABLED} from '@/lib/admin/features.mjs';
import {uuid} from '@/lib/commercial/validation.mjs';
export async function stockHistory(sellerId,page=1){
 const {supabase}=await requireActor({permission:'stock.read'});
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
 redirect("/admin/stock?saved=1");
}
