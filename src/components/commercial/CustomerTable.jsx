"use client";
import {useState} from 'react';
import {customerBalances} from '@/app/admin/commercial-actions';
import {formatMoney} from '@/lib/commercial/format.mjs';
import CustomerDetailModal from './CustomerDetailModal';
export default function CustomerTable({customers,searching,authors=[],currentUser,initialBalances=[],canManage=true,canCollect=false}){
 const [rows,setRows]=useState(customers),[detail,setDetail]=useState(null),[balances,setBalances]=useState(initialBalances),[error,setError]=useState('');
 async function refreshBalances(extraId){
  const ids=[...new Set([...rows.map(row=>row.id),...(extraId?[extraId]:[])])];
  setBalances(null);setError('');
  try{const result=await customerBalances(ids);if(result.error)setError('No pudimos actualizar los saldos. Recargá la página.');else setBalances(result.balances);}catch{setError('No pudimos actualizar los saldos. Recargá la página.');}
 }
 function saved(record){setRows(previous=>previous.some(row=>row.id===record.id)?previous.map(row=>row.id===record.id?record:row):[record,...previous]);refreshBalances(record.id);}
 function deleted(id){setRows(previous=>previous.filter(row=>row.id!==id));setDetail(null);}
 return <section aria-label="Clientes de vendedores">
  {error&&<p role="alert" className="access-error">{error}</p>}
  <div className="commerce-table-wrap dispatch-sheet customer-list-sheet" role="region" aria-label="Clientes registrados" tabIndex={0}>
   <table className="commerce-table"><caption className="commerce-visually-hidden">Clientes, entregas y cobros</caption><thead><tr><th scope="col">Cliente</th><th scope="col">Teléfono</th><th scope="col">Entrega</th><th scope="col">Cobro</th><th scope="col" className={canManage?"customer-add-cell":""}>{canManage?<button type="button" className="dispatch-add-row" aria-label="Crear cliente" title="Crear cliente" onClick={()=>setDetail({customer:null})}>+</button>:<span className="commerce-visually-hidden">Acciones</span>}</th></tr></thead><tbody>
   {rows.map(record=>{const balance=balances?.find(item=>item.customer_id===record.id);return <tr key={record.id}><td><strong>{record.name}</strong></td><td><a href={`tel:${record.phone}`}>{record.phone}</a></td><td>{balance?Number(balance.pending_delivery_count)>0?<><span>{balance.pending_delivery_count} {Number(balance.pending_delivery_count)===1?'pedido pendiente':'pedidos pendientes'}</span></>:'Sin pendientes':'No disponible'}</td><td>{balance?Number(balance.pending_count)>0?<><strong>Pendiente</strong><br/>{formatMoney(balance.pending_amount)}</>:'Al día':'No disponible'}</td><td><button type="button" aria-label={`Ver cliente ${record.name}`} onClick={()=>setDetail({customer:record})}>Ver</button></td></tr>;})}
   </tbody></table>
  </div>
  {!rows.length&&<p className="commerce-empty">{searching?'No encontramos clientes con ese nombre.':'Todavía no hay clientes registrados.'}</p>}
  {detail&&<CustomerDetailModal customer={detail.customer} authors={authors} currentUser={currentUser} canManage={canManage} canCollect={canCollect} onClose={()=>setDetail(null)} onSaved={saved} onDeleted={deleted} onChanged={refreshBalances}/>}
 </section>;
}