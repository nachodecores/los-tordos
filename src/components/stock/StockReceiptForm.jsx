"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {receiveSellerStock} from '@/app/admin/stock/actions';
import {newRequestKey} from '@/lib/commercial/request-key.mjs';
export default function StockReceiptForm({seller,products,onSaved,onClose,onPending}){
 const dialog=useRef(null),titleId=useId();
 const [key]=useState(()=>newRequestKey()),[counts,setCounts]=useState({}),[pending,setPending]=useState(false),[error,setError]=useState('');
 const items=products.filter(product=>(counts[product.id]??0)>0).map(product=>({product_id:product.id,quantity:counts[product.id]}));
 useEffect(()=>{
  const element=dialog.current,previousFocus=document.activeElement,previousOverflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=previousOverflow;if(previousFocus?.isConnected)previousFocus.focus();};
 },[]);
 function close(){if(!pending)onClose();}
 function adjust(id,delta){setCounts(previous=>({...previous,[id]:Math.max(0,Math.min(9999,(previous[id]??0)+delta))}));}
 async function save(event){
  event.preventDefault();if(pending||!items.length)return;
  const form=new FormData(event.currentTarget);setPending(true);onPending(true);setError('');
  try{const result=await receiveSellerStock(form);if(result.error)setError(result.error);else onSaved(result.receipt.accounts);}
  catch{setError('No pudimos confirmar la entrega. Reintentá este mismo formulario para comprobarla sin duplicarla.');}
  finally{setPending(false);onPending(false);}
 }
 return <dialog ref={dialog} className="production-modal seller-customer-modal seller-stock-receipt-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;
  const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={titleId}>Entregar mercadería</h2><button type="button" className="production-modal-close" aria-label="Cerrar entrega de mercadería" disabled={pending} onClick={close}>×</button></div>
  <form className="access-form seller-stock-receipt" onSubmit={save} aria-busy={pending}>
  <input type="hidden" name="request_key" value={key}/><input type="hidden" name="seller_id" value={seller.id}/><input type="hidden" name="items" value={JSON.stringify(items)}/>
  <fieldset disabled={pending}><div className="sale-product-counters">{products.map(product=><div className="sale-product-counter" key={product.id}><strong>{product.name}</strong><div className="sale-unit-stepper" role="group" aria-label={`Unidades a entregar de ${product.name}`}><button type="button" disabled={!counts[product.id]} aria-label={`Quitar una unidad de ${product.name}`} onClick={()=>adjust(product.id,-1)}>−</button><output aria-live="polite">{counts[product.id]??0}</output><button type="button" disabled={counts[product.id]===9999} aria-label={`Agregar una unidad de ${product.name}`} onClick={()=>adjust(product.id,1)}>+</button></div></div>)}</div><label>Observaciones<textarea name="reason" maxLength={950} rows={2}/></label></fieldset>
  {error&&<p role="alert" className="access-error">{error}</p>}
  <div className="production-modal-actions"><button type="button" disabled={pending} onClick={close}>Cancelar</button><button type="submit" disabled={pending||!items.length}>{pending?'Registrando…':'Registrar entrega'}</button></div>
 </form></dialog>;
}
