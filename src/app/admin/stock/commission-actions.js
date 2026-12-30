"use server";
import {revalidatePath} from 'next/cache';
import {requireActor} from '@/lib/auth/access';
import {uuid,money,text} from '@/lib/commercial/validation.mjs';
import {saveError} from '@/lib/commercial/errors.mjs';
export async function commissionStatement(sellerId,page=1){
 const {supabase}=await requireActor({permission:'stock.read'});
 let id;
 try{id=uuid(sellerId,true);}catch(error){return {error:error.message};}
 if(!Number.isSafeInteger(page)||page<1||page>100000)return {error:'Página inválida.'};
 const {data,error}=await supabase.rpc('seller_commission_statement',{p_seller:id,p_page:page});
 return error?{error:saveError(error)}:{statement:data};
}

export async function sellerAccount(sellerId,salesPage=1,paymentsPage=1){
 const {supabase}=await requireActor({permission:'stock.read'});
 let id;
 try{id=uuid(sellerId,true);}catch(error){return {error:error.message};}
 if(![salesPage,paymentsPage].every(page=>Number.isSafeInteger(page)&&page>=1&&page<=100000))return {error:'Página inválida.'};
 const {data,error}=await supabase.rpc('seller_account_detail',{p_seller:id,p_sales_page:salesPage,p_payments_page:paymentsPage});
 return error?{error:saveError(error)}:{account:data};
}
export async function recordCommissionPayment(form){
 const {supabase}=await requireActor({permission:'users.manage'});
 let args;
 try{
  const amount=money(form.get('amount')),date=String(form.get('date')??''),method=String(form.get('method')??'');
  if(!amount||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['transfer','mercadopago','other'].includes(method))throw new Error('Revisá importe, fecha y medio del pago.');
  args={p_key:uuid(form.get('request_key'),true),p_seller:uuid(form.get('seller_id'),true),p_amount:amount,p_date:date,p_method:method,p_reference:text(form.get('reference'),'la referencia del pago',500)};
 }catch(error){return {error:error.message};}
 const {data,error}=await supabase.rpc('record_seller_commission_payment',args);
 if(error)return {error:error.message==='Payment exceeds commission balance'?'El importe supera el saldo de comisiones pendiente. Revisá si otro administrador ya registró un pago.':error.message==='Request key already used'?'Este formulario ya se utilizó. Cerrá y volvé a abrir el detalle.':saveError(error)};
 revalidatePath('/admin/stock');revalidatePath('/admin/dashboard');revalidatePath(`/admin/stock/${args.p_seller}`);
 const {data:account}=await supabase.rpc('seller_account_summary',{p_seller:args.p_seller});
 return {paymentId:data,account:account??null};
}
