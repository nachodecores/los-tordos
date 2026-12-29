"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Image from 'next/image';
import {customerBalances} from '@/app/admin/commercial-actions';
import {customerOrderState} from '@/lib/commercial/customer-state.mjs';
import CustomerDetailModal from './CustomerDetailModal';
import LiveCustomerSearch from './LiveCustomerSearch';
import GoogleMapsLink from './GoogleMapsLink';
export default function CustomerTable(props){
 const router=useRouter(),[creating,setCreating]=useState(false),[created,setCreated]=useState(null);
 return <section aria-label="Clientes particulares">
  <div className="seller-orders-heading customer-list-heading"><h1>Clientes particulares</h1>{props.canManage!==false&&<button type="button" className="seller-new-order" onClick={()=>setCreating(true)}>Nuevo +</button>}</div>
  <LiveCustomerSearch initialQuery={props.initialQuery}/>
  <CustomerRows key={props.listingKey} {...props} newCustomer={created?.listingKey===props.listingKey?created.record:null}/>
  {creating&&<CustomerDetailModal customer={null} authors={props.authors??[]} currentUser={props.currentUser} canManage canCollect={props.canCollect??false} onClose={()=>setCreating(false)} onSaved={record=>{setCreated({listingKey:props.listingKey,record});setCreating(false);router.refresh();}} onDeleted={()=>{}} onChanged={()=>{}}/>}
 </section>;
}
function CustomerRows({customers,searching,authors=[],currentUser,initialBalances=[],canManage=true,canCollect=false,newCustomer=null}){
 const [rows,setRows]=useState(customers),[detail,setDetail]=useState(null),[balances,setBalances]=useState(initialBalances),[error,setError]=useState('');
 const [appliedCustomer,setAppliedCustomer]=useState(null);
 // Incorporar el alta confirmada sin esperar una navegación ni reiniciar el buscador.
 if(newCustomer&&newCustomer!==appliedCustomer){
  setAppliedCustomer(newCustomer);
  setRows(previous=>[newCustomer,...previous.filter(row=>row.id!==newCustomer.id)]);
  setBalances(previous=>[{customer_id:newCustomer.id,pending_delivery_count:0,pending_count:0,pending_amount:'0'},...(previous??[]).filter(item=>item.customer_id!==newCustomer.id)]);
 }
 async function refreshBalances(extraId){
  const ids=[...new Set([...rows.map(row=>row.id),...(extraId?[extraId]:[])])];
  setBalances(null);setError('');
  try{const result=await customerBalances(ids);if(result.error)setError('No pudimos actualizar los saldos. Recargá la página.');else setBalances(result.balances);}catch{setError('No pudimos actualizar los saldos. Recargá la página.');}
 }
 function saved(record){setRows(previous=>previous.some(row=>row.id===record.id)?previous.map(row=>row.id===record.id?record:row):[record,...previous]);refreshBalances(record.id);}
 function deleted(id){setRows(previous=>previous.filter(row=>row.id!==id));setDetail(null);}
 return <section id="customer-list-results" aria-label="Clientes de vendedores">
  {error&&<p role="alert" className="access-error">{error}</p>}
  <div className="commerce-table-wrap dispatch-sheet customer-list-sheet" role="region" aria-label="Clientes registrados" tabIndex={0}>
   <table className="commerce-table"><caption className="commerce-visually-hidden">Clientes y estado de sus pedidos</caption><colgroup><col/><col className="customer-whatsapp-column"/><col className="customer-state-column"/><col className="customer-action-column"/></colgroup><tbody>
   {rows.map(record=>{const state=customerOrderState(balances?.find(item=>item.customer_id===record.id));return <tr key={record.id}><td><div className="customer-name-contact"><div className="customer-name-address"><button type="button" className="customer-name-button" aria-label={`Ver cliente ${record.name}`} onClick={()=>setDetail({customer:record})}>{record.name}</button><div className="customer-address-location"><small>{(Array.isArray(record.commercial_addresses)?record.commercial_addresses[0]:record.commercial_addresses)?.address_text||'Sin dirección registrada'}</small><GoogleMapsLink name={record.name} address={(Array.isArray(record.commercial_addresses)?record.commercial_addresses[0]:record.commercial_addresses)?.address_text}/></div></div></div></td><td className="customer-whatsapp-cell"><a className="customer-whatsapp-link" href={`https://wa.me/${record.phone.replace(/\D/g,'')}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${record.name}`} title="Abrir WhatsApp"><Image src="/logos/whatsapp-official.svg" alt="" width={20} height={20}/></a></td><td><span className={`customer-order-status is-${state.key}`}>{state.label}</span></td><td><button type="button" className="customer-open-button" aria-label={`Ver cliente ${record.name}`} onClick={()=>setDetail({customer:record})}>›</button></td></tr>;})}
   </tbody></table>
  </div>
  {!rows.length&&<p className="commerce-empty">{searching?'No encontramos clientes con ese nombre.':'Todavía no hay clientes registrados.'}</p>}
  {detail&&<CustomerDetailModal customer={detail.customer} authors={authors} currentUser={currentUser} canManage={canManage} canCollect={canCollect} onClose={()=>setDetail(null)} onSaved={saved} onDeleted={deleted} onChanged={refreshBalances}/>}
 </section>;
}
