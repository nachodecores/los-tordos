"use client";
import PanelIcon from '@/components/admin/PanelIcon';
import {useEffect,useId,useRef,useState} from 'react';
import {saleOptions,registerPurchase,customerBalances,searchSaleCustomers} from '@/app/admin/commercial-actions';
import {customerOrderState} from '@/lib/commercial/customer-state.mjs';
import {formatMoney} from '@/lib/commercial/format.mjs';
import CustomerDetailModal from './CustomerDetailModal';
import {newRequestKey} from '@/lib/commercial/request-key.mjs';
export default function SaleModal({customer,onClose,onSaved,initialOptions}){
 const dialog=useRef(null),title=useId();
 const [customerId,setCustomerId]=useState(customer?.id??'');
 const [customerStatus,setCustomerStatus]=useState(null);
 const customerReady=customerStatus?.id===customerId;
 const canOrder=customerReady&&customerStatus.state.canOrder;
 const [search,setSearch]=useState(''),[searchOpen,setSearchOpen]=useState(false),[creating,setCreating]=useState(false),[method,setMethod]=useState('');
 const [options,setOptions]=useState(()=>initialOptions?{...initialOptions,key:newRequestKey()}:null),[counts,setCounts]=useState({}),[pending,setPending]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState('');
 const [picked,setPicked]=useState(customer??null),[searchResult,setSearchResult]=useState({query:'',customers:[],error:''});
 const products=options?.products??[];
 const selectedCustomer=customer??picked;
 const normalized=search.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const searching=Boolean(normalized&&searchOpen&&searchResult.query!==search.trim());
 const matches=normalized&&searchResult.query===search.trim()?searchResult.customers:[];
 useEffect(()=>{
  const query=search.trim();
  if(customer||!searchOpen||!query)return;
  let active=true;
  const timer=setTimeout(()=>{
   searchSaleCustomers(query).then(result=>{if(active)setSearchResult({query,customers:result.customers??[],error:result.error??''});})
    .catch(()=>{if(active)setSearchResult({query,customers:[],error:'No pudimos buscar clientes. Volvé a intentar.'});});
  },250);
  return()=>{active=false;clearTimeout(timer);};
 },[search,searchOpen,customer]);
 const items=products.filter(product=>(counts[product.id]??0)>0).map(product=>({product_id:product.id,version:product.version,quantity:counts[product.id]}));
 const cents=products.reduce((sum,product)=>{
  if(!product.unit_price)return sum;
  const [whole,fraction='']=product.unit_price.split('.');
  return sum+(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')))*BigInt(counts[product.id]??0);
 },0n);
 const total=`${cents/100n}.${String(cents%100n).padStart(2,'0')}`;
 useEffect(()=>{
  if(!customerId)return;
  let active=true;
  customerBalances([customerId]).then(result=>{if(active)setCustomerStatus({id:customerId,state:customerOrderState(result.error?null:result.balances?.find(item=>item.customer_id===customerId))});}).catch(()=>{if(active)setCustomerStatus({id:customerId,state:customerOrderState(null)});});
  return()=>{active=false;};
 },[customerId]);
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';let active=true;
  if(!initialOptions)saleOptions().then(result=>{if(!active)return;if(result.error)setError(result.error);else setOptions(result);}).catch(()=>{if(active)setError('No pudimos cargar el formulario. Cerrá y volvé a intentar.');});
  return()=>{active=false;element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[customer,initialOptions]);
 function close(){if(!pending&&!creating&&(!items.length||window.confirm('¿Cerrar sin registrar la venta?')))onClose();}
 function adjust(id,delta){setCounts(previous=>({...previous,[id]:Math.max(0,Math.min(9999,(previous[id]??0)+delta))}));}
 async function save(event){
  event.preventDefault();if(pending||blocked||!items.length||!canOrder)return;
  const form=new FormData(event.currentTarget);setPending(true);setError('');
  try{const result=await registerPurchase(form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.record);}
  catch{setError('No pudimos confirmar el registro. Podés reintentar este formulario sin duplicar la compra.');}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal seller-customer-modal sale-registration-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}}>
  <div className="production-modal-heading"><h2 id={title}>Registrar venta{customer?' · '+customer.name:''}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
  <form className="access-form production-modal-form" onSubmit={save} aria-busy={pending}>
   <input type="hidden" name="request_key" value={options?.key??''}/><input type="hidden" name="items" value={JSON.stringify(items)}/>
   <input type="hidden" name="customer_id" value={customerId}/>
   <fieldset disabled={pending||blocked||!options}>
    {!customer&&<div className="sale-customer-search"><label>Cliente<input type="search" placeholder="Buscar por nombre o teléfono" maxLength={100} value={search} onFocus={()=>setSearchOpen(true)} onChange={event=>{setSearch(event.target.value);setSearchOpen(true);}}/></label>
     {searchOpen&&<div className="sale-customer-results"><ul aria-label="Resultados de clientes">{matches.map(item=><li key={item.id}><button type="button" onClick={()=>{setPicked(item);setCustomerId(item.id);setSearch('');setSearchOpen(false);}}><strong>{item.name}</strong><small>{item.phone}</small></button></li>)}</ul>{searching?<p role="status">Buscando…</p>:normalized&&searchResult.error?<p role="alert">{searchResult.error}</p>:normalized&&!matches.length&&<p>No encontramos ese cliente.</p>}<button type="button" onClick={()=>setCreating(true)}>+ Nuevo</button></div>}
     {selectedCustomer&&<p className="sale-selected-customer"><strong>{selectedCustomer.name}</strong> · {selectedCustomer.phone}</p>}
    </div>}
    {customerId&&(!customerReady?<p role="status">Verificando estado del cliente…</p>:!canOrder&&<p role="status">{customerStatus.state.key==='unknown'?'No pudimos verificar el estado del cliente. Cerrá y volvé a intentar.':'Este cliente tiene un pedido pendiente. Debe estar entregado y cobrado antes de crear otro.'}</p>)}
    <div className="sale-product-counters">{products.map(product=>{
     const ready=Boolean(product.nominal_weight_grams&&product.price_per_kg&&product.unit_price),count=counts[product.id]??0;
     return <div className="sale-product-counter" key={product.id}><div><strong>{product.name}</strong><small>{ready?`${formatMoney(product.unit_price)} / un.`:'Falta configurar peso o precio'}</small></div><div className="sale-unit-stepper" role="group" aria-label={`Unidades de ${product.name}`}><button type="button" aria-label={`Quitar una unidad de ${product.name}`} disabled={!ready||count===0} onClick={()=>adjust(product.id,-1)}>−</button><output aria-live="polite" aria-label={`Cantidad de ${product.name}`}>{count}</output><button type="button" aria-label={`Agregar una unidad de ${product.name}`} disabled={!ready||count===9999} onClick={()=>adjust(product.id,1)}>+</button></div></div>;
    })}</div>
    <label>Forma de pago<select name="payment_method" required value={method} onChange={event=>setMethod(event.target.value)}><option value="">Seleccionar</option><option value="transfer">Transferencia bancaria</option><option value="mercadopago">Mercado Pago</option></select></label>
    {method==='mercadopago'&&<p role="status">Falta conectar Mercado Pago para generar el link de pago.</p>}
   </fieldset>
   <p className="sale-purchase-total">Total <strong>{formatMoney(total)}</strong></p>
   {!options&&!error&&<p role="status">Cargando formulario…</p>}
   {options&&!products.length&&<p role="status">No hay productos disponibles.</p>}
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions"><button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={pending||blocked||!items.length||!customerId||!canOrder||!method||method==='mercadopago'}>{pending?'Registrando…':'Registrar venta'}</button></div>
  </form>
  {creating&&<CustomerDetailModal customer={null} authors={[]} canManage canCollect={false} onClose={()=>setCreating(false)} onSaved={record=>{setOptions(previous=>({...previous,customers:[...previous.customers,record]}));setPicked(record);setCustomerId(record.id);setSearch('');setSearchOpen(false);setCreating(false);}} onDeleted={()=>{}} onChanged={()=>{}}/>}
 </dialog>;
}
