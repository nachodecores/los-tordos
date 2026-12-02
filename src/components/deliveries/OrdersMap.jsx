'use client';
import {useState} from 'react';
import Link from 'next/link';
import InteractiveMap from '@/components/geo/InteractiveMap';
import {orderMarkers} from '@/lib/deliveries/map.mjs';

export default function OrdersMap({orders,truncated}){
 const [filter,setFilter]=useState('all');
 const visible=orders.filter(order=>filter==='all'||(filter==='available'?order.delivery_status==='available':order.delivery_status!=='available'));
 const {markers,pending,count}=orderMarkers(visible);
 return <>
  <div className="orders-map-toolbar"><label>Mostrar<select value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">Disponibles y reservados</option><option value="available">Disponibles</option><option value="reserved">Reservados</option></select></label><a href="#orders-list">Ver lista de pedidos</a></div>
  <p className="panel-muted">{count} pedidos ubicados · Verde: disponible · Naranja: reservado · Violeta: ambos en el mismo domicilio.</p>
  {truncated&&<p role="status">Hay más pedidos que los cargados en este mapa (hasta 500 por estado). Consultá la lista completa de pedidos.</p>}
  {!visible.length&&<p className="commerce-empty">No hay pedidos pendientes en esta vista.</p>}
  <InteractiveMap markers={markers} selecting={false} label="Mapa de pedidos disponibles y reservados" fitLabel="Ver todos los pedidos"/>
  {!!pending.length&&<p role="status">{pending.length} pedidos sin ubicación válida: {pending.map((order,index)=><span key={order.id}>{index?', ':''}<Link href={'/admin/orders/'+order.id}>#{order.number}</Link></span>)}</p>}
  <p className="panel-muted">Cada punto usa la dirección acordada en el pedido. Cambiar la ficha del cliente no modifica pedidos ya confirmados.</p>
 </>;
}
