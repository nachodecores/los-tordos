"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Image from 'next/image';
import {deliverSale} from '@/app/admin/commercial-actions';
import PanelIcon from '@/components/admin/PanelIcon';
import SellerOrderDetailModal from './SellerOrderDetailModal';
function contactHref(phone){const digits=String(phone??'').replace(/\D/g,'');return /^[1-9]\d{7,14}$/.test(digits)?`https://wa.me/${digits}`:null;}
export default function SellerOrders({orders=[],onNew,onNotice,canDeliver=true}){
 const router=useRouter();
 const [selectedOrder,setSelectedOrder]=useState(null);
 const [delivering,setDelivering]=useState(null),[deliveryError,setDeliveryError]=useState(''),[completed,setCompleted]=useState([]);
 const pendingOrders=orders.filter(order=>order.payment_status!=='paid').map(order=>completed.includes(order.id)?{...order,delivered_at:order.delivered_at||'confirmed'}:order);
 async function deliver(order){
  if(delivering||!window.confirm(`¿Confirmás que entregaste el pedido de ${order.customer_name}? Se descontarán ${order.package_count} unidades del stock del vendedor.`))return;
  setDelivering(order.id);setDeliveryError('');
  try{const result=await deliverSale(order.id);if(result.error){setDeliveryError(result.error);return;}setCompleted(previous=>[...previous,order.id]);onNotice?.('Pedido entregado.');router.refresh();}
  catch{setDeliveryError('No pudimos confirmar la entrega. Recargá la pantalla para comprobar su estado antes de reintentar.');}
  finally{setDelivering(null);}
 }
 return <>
  <section id="pedidos" className="seller-dashboard-block seller-orders-section"><div className="seller-orders-heading"><h2 className="seller-stock-title">Pedidos</h2>{onNew&&<button type="button" className="seller-new-order" onClick={onNew}>Nuevo +</button>}</div>
   {deliveryError&&<p role="alert" className="access-error">{deliveryError}</p>}
   {pendingOrders.length?<ul className="seller-order-list">{pendingOrders.map(order=>{
    const whatsapp=contactHref(order.customer_phone),state=order.payment_status==='paid'?'Cobrado':order.delivered_at?'Entregado':'Pedido';
    return <li key={order.id}><div className="seller-order-contact"><div className="seller-order-customer"><strong>{order.customer_name}</strong><p>{order.delivery_address||'Sin dirección registrada'}</p></div>
     {whatsapp?<a className="seller-order-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${order.customer_name}`}><Image src="/logos/whatsapp-official.svg" alt="" width={26} height={26}/></a>:<span className="seller-order-whatsapp is-unavailable" title="Sin teléfono válido" aria-label="WhatsApp no disponible"><Image src="/logos/whatsapp-official.svg" alt="" width={26} height={26}/></span>}
     </div><button type="button" className="seller-order-detail-button" aria-label={`Ver pedido de ${order.customer_name}`} title="Ver pedido" aria-haspopup="dialog" onClick={()=>setSelectedOrder(order)}><PanelIcon name="orders"/></button>
     <div className="seller-order-state"><span className={`seller-sale-status${state==='Cobrado'?' is-paid':''}`}>{state}</span>{canDeliver&&!order.delivered_at&&<button type="button" disabled={delivering!==null} onClick={()=>deliver(order)}>{delivering===order.id?'Confirmando…':'Entregar'}</button>}</div>
    </li>;
   })}</ul>:<p>No hay pedidos pendientes.</p>}
  </section>
  {selectedOrder&&<SellerOrderDetailModal order={selectedOrder} onClose={()=>setSelectedOrder(null)}/>}
 </>;
}
