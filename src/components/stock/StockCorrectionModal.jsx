"use client";
import {useEffect,useId,useRef,useState} from 'react';
import StockMovementForm from './StockMovementForm';
export default function StockCorrectionModal({seller,products,accounts,couriers,requestKey,onClose}){
 const dialog=useRef(null),title=useId();
 const [pending,setPending]=useState(false);
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(!pending)onClose();}
 return <dialog ref={dialog} className="production-modal seller-customer-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;
  const r=event.currentTarget.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={title}>Corregir stock</h2><button type="button" className="production-modal-close" disabled={pending} aria-label="Cerrar corrección" onClick={close}>×</button></div>
  <StockMovementForm correctionOnly requestKey={requestKey} couriers={couriers} products={products} accounts={accounts} returnTo={`/admin/stock/${seller.id}`} courierId={seller.id} onPending={setPending}/>
 </dialog>;
}
