"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

import SaleModal from './SaleModal';
import IndicatorValue from '@/components/admin/IndicatorValue';
import SellerCommissionBalance from './SellerCommissionBalance';
import {deliverSale} from '@/app/admin/commercial-actions';
import PanelIcon from '@/components/admin/PanelIcon';
import SellerOrderDetailModal from './SellerOrderDetailModal';

function contactHref(phone){const digits=String(phone??'').replace(/\D/g,'');return /^[1-9]\d{7,14}$/.test(digits)?`https://wa.me/${digits}`:null;}

export default function SellerDashboard({stock,orders=[],initialSaleOptions,sellerId,commissionStatement}){
 const router=useRouter();
 const [notice,setNotice]=useState('');
 const [selling,setSelling]=useState(false);
 const [selectedOrder,setSelectedOrder]=useState(null);
 const [delivering,setDelivering]=useState(null),[deliveryError,setDeliveryError]=useState(''),[completed,setCompleted]=useState([]);
 const pendingOrders=orders.filter(order=>order.payment_status!=='paid').map(order=>completed.includes(order.id)?{...order,delivered_at:order.delivered_at||'confirmed'}:order);
 async function deliver(order){
  if(delivering||!window.confirm(`¿Confirmás que entregaste el pedido de ${order.customer_name}? Se descontarán ${order.package_count} unidades de tu stock.`))return;
  setDelivering(order.id);setDeliveryError('');
  try{const result=await deliverSale(order.id);if(result.error){setDeliveryError(result.error);return;}setCompleted(previous=>[...previous,order.id]);setNotice('Pedido entregado.');router.refresh();}
  catch{setDeliveryError('No pudimos confirmar la entrega. Recargá la pantalla para comprobar su estado antes de reintentar.');}
  finally{setDelivering(null);}
 }
 return <section className="seller-dashboard" aria-label="Mi actividad de ventas">
  <section id="mi-stock" className="seller-dashboard-block seller-stock-section"><div className="dispatch-toolbar dispatch-page-heading stock-section-heading"><div className="panel-page-heading"><h2 aria-label="Mi Stock"><svg className="stock-title-lettering" viewBox="0 0 600 100" aria-hidden="true" focusable="false"><text x="600" y="100" textAnchor="end" fontSize="94" letterSpacing="-7">MI STOCK</text></svg></h2></div></div>
   <div className="dairy-stock-visuals seller-stock-panel">
    {stock.length?<ul className="seller-inventory">{stock.map(account=><li key={account.product_id}><span className="seller-stock-product-name">{account.product_name}</span><div className="seller-stock-balance"><strong><IndicatorValue value={account.balance}/></strong><small>un. disponibles</small></div></li>)}</ul>:<p>Todavía no hay productos registrados.</p>}
    <Link className="seller-stock-movements" href="/admin/stock">Ver movimientos de stock <span aria-hidden="true">›</span></Link>
   </div>
  </section>
  {notice&&<p role="status">{notice}</p>}
  <section id="pedidos" className="seller-dashboard-block seller-orders-section"><div className="seller-orders-heading"><h2 className="seller-stock-title">Pedidos</h2><button type="button" className="seller-new-order" onClick={()=>{setNotice('');setSelling(true);}}>Nuevo +</button></div>
   {deliveryError&&<p role="alert" className="access-error">{deliveryError}</p>}
   {pendingOrders.length?<ul className="seller-order-list">{pendingOrders.map(order=>{
    const whatsapp=contactHref(order.customer_phone),state=order.payment_status==='paid'?'Cobrado':order.delivered_at?'Entregado':'Pedido';
    return <li key={order.id}><div className="seller-order-contact"><div className="seller-order-customer"><strong>{order.customer_name}</strong><p>{order.delivery_address||'Sin dirección registrada'}</p></div>
     {whatsapp?<a className="seller-order-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${order.customer_name}`}><Image src="/logos/whatsapp-official.svg" alt="" width={26} height={26}/></a>:<span className="seller-order-whatsapp is-unavailable" title="Sin teléfono válido" aria-label="WhatsApp no disponible"><Image src="/logos/whatsapp-official.svg" alt="" width={26} height={26}/></span>}
     </div><button type="button" className="seller-order-detail-button" aria-label={`Ver pedido de ${order.customer_name}`} title="Ver pedido" aria-haspopup="dialog" onClick={()=>setSelectedOrder(order)}><PanelIcon name="orders"/></button>
     <div className="seller-order-state"><span className={`seller-sale-status${state==='Cobrado'?' is-paid':''}`}>{state}</span>{!order.delivered_at&&<button type="button" disabled={delivering!==null} onClick={()=>deliver(order)}>{delivering===order.id?'Confirmando…':'Entregar'}</button>}</div>
    </li>;
   })}</ul>:<p>No tenés pedidos pendientes.</p>}
  </section>
  <SellerCommissionBalance sellerId={sellerId} statement={commissionStatement}/>
  {selling&&<SaleModal initialOptions={initialSaleOptions} onClose={()=>setSelling(false)} onSaved={()=>{setSelling(false);setNotice('Venta registrada.');router.refresh();}}/>}
  {selectedOrder&&<SellerOrderDetailModal order={selectedOrder} onClose={()=>setSelectedOrder(null)}/>}
 </section>;
}
