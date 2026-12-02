'use server';
import {LEGACY_DELIVERIES_ENABLED} from "@/lib/admin/features.mjs";
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requireActor} from '@/lib/auth/access';
import {deliveryData} from '@/lib/deliveries/validation.mjs';
import {saveError} from '@/lib/commercial/errors.mjs';
export async function operateDelivery(_previous,form){
 if(!LEGACY_DELIVERIES_ENABLED)return {error:"El circuito anterior de mapas y reparto fue retirado."};
 let args;
 try{args=deliveryData(form);}catch(error){return {error:error.message};}
 const {supabase}=await requireActor({permission:['release','reassign'].includes(args.p_action)?'deliveries.manage':'deliveries.operate'});
 const {error}=await supabase.rpc('operate_commercial_delivery',args);
 if(error){
  const messages={'Insufficient available stock':'El repartidor no tiene stock suficiente, contando sus otras reservas.',
   'Active courier required':'Elegí un repartidor activo que haya completado su cuenta.',
   'Order not available':'Otro repartidor ya reservó este pedido. Recargá la página.',
   'Reserved order required':'El pedido ya no tiene una reserva pendiente. Recargá la página.',
   'Order already delivered':'El pedido ya está entregado.',
   'Courier unchanged':'Elegí un repartidor diferente.',
   'Incomplete order':'El pedido no tiene todos los productos y precios necesarios.',
   'Request key already used':'Esta operación ya fue utilizada. Recargá la página.'};
  return {error:messages[error.message]||saveError(error)};
 }
 for(const path of ['/admin','/admin/orders','/admin/stock','/admin/orders/'+args.p_id])revalidatePath(path);
 redirect('/admin/orders/'+args.p_id+'?saved=1');
}
