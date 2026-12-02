import {notFound} from "next/navigation";
import {LEGACY_DELIVERIES_ENABLED} from "@/lib/admin/features.mjs";
import Link from 'next/link';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import AdminShell from '@/components/admin/AdminShell';
import {PageHeading,LoadError,EmptyState} from '@/components/commercial/CommercePage';
import {formatDate} from '@/lib/commercial/format.mjs';
import {deliveryLabels} from '@/lib/deliveries/validation.mjs';
import OrdersMap from '@/components/deliveries/OrdersMap';
import {loadOrderMap} from '@/lib/deliveries/map.mjs';
export default async function OrdersPage({searchParams}){
 if(!LEGACY_DELIVERIES_ENABLED)notFound();
 const {profile,supabase}=await requireActor({permission:'deliveries.operate'});
 const query=await searchParams,manager=hasPermission(profile.roles,'deliveries.manage');
 const filter=['available','reserved','delivered','all'].includes(query.state)?query.state:'available';
 const page=Math.min(100000,Math.max(1,parseInt(query.page,10)||1));
 const [{data:orders,error},mapData]=await Promise.all([
  supabase.rpc('commercial_delivery_orders',{p_page:page,p_filter:filter}),
  loadOrderMap(supabase),
 ]);
 if(error)return <LoadError profile={profile} error={error}/>;
 const total=Number(orders[0]?.total_count||0),base='/admin/orders?state='+filter+'&page=';
 // El componente de mapa no recibe telefonos, importes ni productos.
 const mapOrders=mapData.orders.map(({id,number,delivery_status,recipient_name,delivery_address_text,latitude,longitude,courier_name})=>({id,number,delivery_status,recipient_name,delivery_address_text,latitude,longitude,courier_name}));
 return <AdminShell profile={profile}><PageHeading eyebrow="Reparto" title="Pedidos" description="Reservas libres y entregas con stock controlado."/>
 <section className="panel-orders-map" aria-labelledby="map-heading"><h2 id="map-heading">Mapa de pedidos</h2>{mapData.error?<p role="alert">No pudimos cargar los pedidos del mapa. Recargá para intentar nuevamente.</p>:<OrdersMap orders={mapOrders} truncated={mapData.truncated}/>}</section>
 <form id="orders-list" method="get" className="commerce-search"><label>Mostrar<select name="state" defaultValue={filter}><option value="available">Disponibles</option><option value="reserved">{manager?'Reservados':'Mis reservas'}</option><option value="delivered">{manager?'Entregados':'Mis entregas'}</option><option value="all">Todos los pedidos a mi alcance</option></select></label><button type="submit">Ver</button></form>
 {!orders.length?<EmptyState>No hay pedidos en esta lista. Los pedidos confirmados aparecerán al conectar WhatsApp.</EmptyState>:<div className="commerce-table-wrap"><table className="commerce-table"><caption className="commerce-visually-hidden">Pedidos de reparto</caption><thead><tr><th>Pedido</th><th>Cliente y dirección</th><th>Estado</th><th>Repartidor</th><th>Confirmado</th></tr></thead><tbody>{orders.map(order=><tr key={order.id}><td><Link href={'/admin/orders/'+order.id}>#{order.number}</Link><small>{order.items.reduce((sum,item)=>sum+item.quantity,0)} paquetes</small></td><td>{order.recipient_name}<small>{order.delivery_address_text}</small></td><td>{deliveryLabels[order.delivery_status]}</td><td>{order.courier_name||'Sin reservar'}</td><td>{formatDate(order.confirmed_at)}</td></tr>)}</tbody></table></div>}
 <nav className="commerce-pagination" aria-label="Páginas de pedidos">{page>1&&<Link href={base+(page-1)}>Anterior</Link>}<span>Página {page}</span>{page*25<total&&<Link href={base+(page+1)}>Siguiente</Link>}</nav>
 </AdminShell>;
}
