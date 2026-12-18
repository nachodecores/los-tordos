"use client";
import {useEffect,useId,useRef} from 'react';
import PanelIcon from '@/components/admin/PanelIcon';
import {formatMoney} from '@/lib/commercial/format.mjs';

export default function SellerOrderDetailModal({order,onClose}){
 const dialog=useRef(null),title=useId();
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 return <dialog ref={dialog} className="production-modal seller-order-detail-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;
  const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onClose();
 }}>
  <div className="production-modal-heading"><h2 id={title}>{order.customer_name}</h2><button type="button" className="production-modal-close" aria-label="Cerrar detalle del pedido" onClick={onClose}><PanelIcon name="close"/></button></div>
  <p className="panel-muted">{order.delivery_address||'Sin dirección registrada'}</p>
  <ul className="seller-order-modal-items">{(order.items??[order]).map(item=><li key={item.id}><span>{item.product_name}</span><strong>{item.package_count} un.</strong></li>)}</ul>
  <div className="seller-order-modal-total"><span>Total</span><strong>{formatMoney(order.total_amount)}</strong></div>
 </dialog>;
}
