"use client";
import PanelIcon from "@/components/admin/PanelIcon";
import {useEffect,useId,useRef,useState} from 'react';
import {saleOptions,registerSale} from '@/app/admin/commercial-actions';
import {formatMoney} from '@/lib/commercial/format.mjs';
import DecimalInput from './DecimalInput';
export default function SaleModal({customer,onClose,onSaved}){
 const dialog=useRef(null),title=useId();
 const [options,setOptions]=useState(null),[productId,setProduct]=useState(''),[count,setCount]=useState('1'),[kg,setKg]=useState(''),[manual,setManual]=useState(false),[pending,setPending]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState('');
 const product=options?.products.find(item=>item.id===productId);
 const ready=product&&product.nominal_weight_grams&&product.price_per_kg&&product.unit_price;
 const calculated=ready&&/^\d+$/.test(count)?String(Number(product.nominal_weight_grams)*Number(count)/1000):'';
 const total=ready&&/^\d+$/.test(count)?(()=>{const [whole,fraction='']=product.unit_price.split('.');const cents=(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')))*BigInt(count);return `${cents/100n}.${String(cents%100n).padStart(2,'0')}`;})():null;
 useEffect(()=>{const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;element.showModal();document.body.style.overflow='hidden';let active=true;saleOptions().then(result=>{if(!active)return;if(result.error)setError(result.error);else{setOptions(result);setProduct(result.products[0]?.id??'');}}).catch(()=>{if(active)setError('No pudimos cargar los productos. Cerrá y volvé a intentar.');});return()=>{active=false;element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};},[]);
 function close(){if(!pending&&(!manual&&count==='1'||window.confirm('¿Cerrar sin registrar la venta?')))onClose();}
 async function save(event){event.preventDefault();if(pending||blocked)return;const form=new FormData(event.currentTarget);setPending(true);setError('');try{const result=await registerSale(form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.record);}catch{setError('No pudimos confirmar el registro. Podés reintentar este mismo formulario sin duplicar la venta.');}finally{setPending(false);}}
 return <dialog ref={dialog} className="production-modal seller-customer-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();}}>
  <div className="production-modal-heading"><h2 id={title}>Agregar pedido · {customer.name}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
  <form className="access-form production-modal-form" onSubmit={save} aria-busy={pending}>
   <input type="hidden" name="customer_id" value={customer.id}/><input type="hidden" name="request_key" value={options?.key??''}/><input type="hidden" name="product_version" value={product?.version??''}/>
   <fieldset disabled={pending||blocked||!options}>
    <label>Producto<select name="product_id" value={productId} required onChange={event=>{setProduct(event.target.value);setManual(false);}}>{options?.products.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Paquetes<input type="text" inputMode="numeric" pattern="[0-9]+" maxLength={10} name="package_count" required value={count} onChange={event=>{setCount(event.target.value);setManual(false);}}/></label>
    <label>Kg totales<DecimalInput name="total_kg" decimals={3} required maxLength={13} value={manual?kg:calculated} onChange={event=>{setManual(true);setKg(event.target.value);}}/></label>
    {manual&&<button type="button" onClick={()=>setManual(false)}>Usar peso de referencia</button>}
   </fieldset>
   {product&&<p>{formatMoney(product.unit_price)} por paquete · <strong>Total: {formatMoney(total)}</strong></p>}
   <p className="panel-muted">Los kg se calculan por defecto y podés corregirlos. El importe se cobra por paquete. Registrar no confirma entrega ni cobro.</p>
   {!options&&!error&&<p role="status">Cargando productos…</p>}
   {options&&!options.products.length&&<p role="status">Primero agregá un producto en Configuración.</p>}
   {product&&!ready&&<p role="status">Completá el peso y el precio por kg de este producto en Configuración para registrar la venta.</p>}
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions"><button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={pending||blocked||!ready}>{pending?'Registrando…':'Registrar pedido'}</button></div>
  </form>
 </dialog>;
}
