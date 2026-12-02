import {LEGACY_DELIVERIES_ENABLED} from "@/lib/admin/features.mjs";
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {randomUUID} from 'node:crypto';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import {uuid} from '@/lib/commercial/validation.mjs';
import {formatDate,formatMoney} from '@/lib/commercial/format.mjs';
import {deliveryLabels,eventLabels} from '@/lib/deliveries/validation.mjs';
import AdminShell from '@/components/admin/AdminShell';
import {PageHeading,LoadError,SavedNotice} from '@/components/commercial/CommercePage';
import DeliveryForm from '@/components/deliveries/DeliveryForm';
export default async function OrderPage({params,searchParams}){
 if(!LEGACY_DELIVERIES_ENABLED)notFound();
 const {profile,supabase}=await requireActor({permission:'deliveries.operate'});
 let id;try{id=uuid((await params).id,true);}catch{notFound();}
 const query=await searchParams,manager=hasPermission(profile.roles,'deliveries.manage');
 const {data:orders,error}=await supabase.rpc('commercial_delivery_orders',{p_id:id});
 if(error)return <LoadError profile={profile} error={error}/>;
 const order=orders[0];if(!order)notFound();
 const canAct=manager||order.assigned_to===profile.id;
 const [{data:events,error:historyError},{data:couriers,error:staffError}]=await Promise.all([
  canAct?supabase.rpc('commercial_delivery_history',{p_id:id}):Promise.resolve({data:[]}),
  manager?supabase.from('staff_profiles').select('id,name').eq('active',true).eq('onboarding_required',false).contains('roles',['reparto']).order('name'):Promise.resolve({data:[]}),
 ]);
 if(historyError||staffError)return <LoadError profile={profile} error={historyError||staffError}/>;
 const requestKey=randomUUID();
 return <AdminShell profile={profile}><Link href="/admin/orders">← Pedidos</Link><PageHeading eyebrow="Reparto" title={'Pedido #'+order.number} description={deliveryLabels[order.delivery_status]}/><SavedNotice saved={query.saved==='1'}/>
 <section className="commerce-section commerce-form-card"><h2>Entrega</h2><p><strong>{order.recipient_name}</strong><br/>{order.delivery_address_text}</p>{order.recipient_phone&&<p>Teléfono: <a href={'tel:'+order.recipient_phone}>{order.recipient_phone}</a></p>}<p>Repartidor: {order.courier_name||'Sin reservar'}</p><ul>{order.items.map(item=><li key={item.product_id}>{item.quantity} × {item.name}</li>)}</ul>{manager&&<p>Total: {formatMoney(order.total_text)}</p>}<p>Confirmado: {formatDate(order.confirmed_at)}</p>{order.reserved_at&&<p>Primera reserva: {formatDate(order.reserved_at)}</p>}{order.delivered_at&&<p>Entregado: {formatDate(order.delivered_at)} · Pago pendiente de confirmación</p>}</section>
 {order.delivery_status!=='delivered'&&(canAct||order.delivery_status==='available')&&<section className="commerce-section commerce-form-card"><h2>Operar pedido</h2><DeliveryForm key={requestKey} requestKey={requestKey} order={order} manager={manager} canReserve={profile.roles.includes('reparto')} couriers={couriers}/></section>}
 {canAct&&<section className="commerce-section"><h2>Historial de reparto</h2>{!events.length?<p className="panel-muted">Todavía no hay movimientos de reparto.</p>:<ol className="commerce-history">{events.map(event=><li key={event.id}><strong>{eventLabels[event.event_type]||event.event_type}</strong><p>{formatDate(event.occurred_at)} · {event.actor_name}</p>{event.details.reason&&<p>{event.details.reason}</p>}</li>)}</ol>}</section>}
 </AdminShell>;
}
