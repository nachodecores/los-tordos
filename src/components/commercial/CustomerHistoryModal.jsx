"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {customerHistory,confirmSalePayment,deliverSale} from '@/app/admin/commercial-actions';
import {formatDate,formatMoney,formatKg} from '@/lib/commercial/format.mjs';
export default function CustomerHistoryModal({customer,canCollect,onClose,onChanged,pendingDeliveries=false,embedded=false,onPending}){
 const dialog=useRef(null),sentinel=useRef(null),nextOffset=useRef(0),inFlight=useRef(true),mounted=useRef(false),title=useId();
 const [sales,setSales]=useState(null),[hasMore,setHasMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[pending,setPending]=useState(false),[selected,setSelected]=useState(null),[reference,setReference]=useState('');
 useEffect(()=>{if(embedded)return;const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;element.showModal();document.body.style.overflow='hidden';return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};},[embedded]);
 useEffect(()=>{onPending?.(pending);},[pending,onPending]);
 useEffect(()=>{let active=true;mounted.current=true;customerHistory(customer.id,0,pendingDeliveries).then(result=>{if(!active)return;if(result.error)setError(result.error);else{setSales(result.sales);nextOffset.current=result.sales.length;setHasMore(result.sales.length===50);}}).catch(()=>{if(active)setError('No pudimos cargar las ventas. Cerrá y volvé a abrirlo.');}).finally(()=>{if(active){inFlight.current=false;setLoading(false);}});return()=>{active=false;mounted.current=false;};},[customer.id,pendingDeliveries]);
 useEffect(()=>{
  if(!hasMore||loading||pending||error||selected||!sentinel.current)return;
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting)||inFlight.current)return;
   inFlight.current=true;setLoading(true);
   customerHistory(customer.id,nextOffset.current,pendingDeliveries).then(result=>{
    if(!mounted.current)return;
    if(result.error){setError(result.error);return;}
    nextOffset.current+=result.sales.length;setHasMore(result.sales.length===50);
    setSales(previous=>{const seen=new Set(previous.map(sale=>sale.id));return [...previous,...result.sales.filter(sale=>!seen.has(sale.id))];});
   }).catch(()=>{if(mounted.current)setError('No pudimos cargar más compras. Cerrá y volvé a abrir la ficha para reintentar.');}).finally(()=>{if(mounted.current){inFlight.current=false;setLoading(false);}});
  },{root:embedded?dialog.current.closest('.customer-detail-history'):dialog.current,rootMargin:'0px 0px 80px 0px'});
  observer.observe(sentinel.current);return()=>observer.disconnect();
 },[customer.id,pendingDeliveries,embedded,hasMore,loading,pending,error,selected,sales]);
 async function reload(){const fresh=await customerHistory(customer.id,0,pendingDeliveries);if(fresh.error){setError(fresh.error);}else{setSales(fresh.sales);nextOffset.current=fresh.sales.length;setHasMore(fresh.sales.length===50);}}
 function close(){if(!pending)onClose();}
 async function deliver(sale){if(pending||loading||!window.confirm(`¿Confirmás que entregaste los ${sale.package_count} paquetes de la venta #${sale.number}? Se descontarán del stock de ${sale.seller_name}.`))return;setPending(true);setError('');try{const result=await deliverSale(sale.id);if(result.error){setError(result.error);return;}onChanged();await reload();}catch{setError('No pudimos confirmar el resultado. Cerrá y volvé a abrir las ventas para comprobarlo antes de continuar.');}finally{setPending(false);}}
 async function confirm(event){event.preventDefault();if(pending||loading||!selected)return;if(!window.confirm(`¿Confirmás haber constatado el pago de ${formatMoney(selected.total_amount)} de la venta #${selected.number}?`))return;setPending(true);setError('');try{const result=await confirmSalePayment(selected.id,reference);if(result.error){setError(result.error);return;}setSelected(null);setReference('');onChanged();await reload();}catch{setError('No pudimos confirmar el resultado. Cerrá y volvé a abrir el historial para comprobarlo.');}finally{setPending(false);}}
 const Container=embedded?'section':'dialog';
 return <Container ref={dialog} className={embedded?'customer-history-embedded':'production-modal customer-history-modal'} aria-labelledby={title} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(embedded||event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}}>
  <div className="production-modal-heading"><h2 id={title}>{pendingDeliveries?'Ventas pendientes de entrega':embedded?'Historial de compras':'Historial'}{!embedded&&` · ${customer.name}`}</h2>{!embedded&&<button className="production-modal-close" type="button" aria-label="Cerrar historial" disabled={pending} onClick={close}>×</button>}</div>
  {error&&<p role="alert" className="access-error">{error}</p>}
  {!sales&&!error&&<p role="status">Cargando historial…</p>}
  {sales?.length===0&&<p>{pendingDeliveries?'No quedan ventas pendientes de entrega en esta página.':'Todavía no hay compras registradas.'}</p>}
  {sales?.map(sale=><article className="customer-history-sale" key={sale.id}><h3>Venta #{sale.number} · {formatDate(sale.created_at)}</h3>{(sale.items??[sale]).map((item,index)=><p key={index}>{item.product_name} · {item.package_count} un. · {formatKg(item.total_kg)} kg</p>)}<p>Vendedor: {sale.seller_name}</p><p><strong>{formatMoney(sale.total_amount)} · {sale.payment_status==='paid'?'Cobrada':'Pendiente de cobro'}</strong></p>
   <p>{sale.delivered_at?`Entregada · ${formatDate(sale.delivered_at)} · ${sale.delivered_by_name}`:'Pendiente de entrega'}</p>
   {pendingDeliveries&&sale.can_deliver&&<button type="button" disabled={pending||loading} onClick={()=>deliver(sale)}>{pending?'Confirmando…':'Marcar entregada'}</button>}
   {sale.payment_status==='paid'?<p>Confirmó {sale.paid_by_name} · {formatDate(sale.paid_at)}<br/>Referencia: {sale.payment_reference}</p>:canCollect&&<button type="button" disabled={pending||loading} onClick={()=>{setSelected(sale);setReference('');setError('');}}>Confirmar pago</button>}
  </article>)}
  {selected&&<form className="access-form" onSubmit={confirm}><h3>Confirmar pago · venta #{selected.number}</h3><label>Referencia del pago<input required maxLength={200} value={reference} disabled={pending} onChange={event=>setReference(event.target.value)}/></label><p>Confirmá únicamente después de constatar el ingreso completo de {formatMoney(selected.total_amount)}.</p><button type="submit" disabled={pending}>{pending?'Confirmando…':'Confirmar pago completo'}</button><button type="button" disabled={pending} onClick={()=>setSelected(null)}>Cancelar</button></form>}
  {sales&&hasMore&&<div ref={sentinel} aria-hidden="true" style={{height:1}}/>}
  {sales&&loading&&<p role="status">Cargando más compras…</p>}
 </Container>;
}
