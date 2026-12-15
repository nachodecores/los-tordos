"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {commissionStatement} from '@/app/admin/stock/commission-actions';
import {formatDateOnly,formatMoney} from '@/lib/commercial/format.mjs';
export default function CommissionHistoryModal({sellerId,sellerName,onClose,initialStatement}){
 const dialog=useRef(null),title=useId();
 const [page,setPage]=useState(1),[data,setData]=useState(initialStatement??null),[loading,setLoading]=useState(!initialStatement),[error,setError]=useState('');
 useEffect(()=>{
  const element=dialog.current,previous=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 },[]);
 useEffect(()=>{
  if(page===1&&initialStatement)return;
  let active=true;
  commissionStatement(sellerId,page).then(result=>{if(!active)return;if(result.error)setError(result.error);else{setData(result.statement);setError('');}}).catch(()=>{if(active)setError('No pudimos cargar la cuenta corriente.');}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[sellerId,page,initialStatement]);
 function change(next){setLoading(!(next===1&&initialStatement));setError('');if(next===1&&initialStatement)setData(initialStatement);setPage(next);}
 return <dialog ref={dialog} className="production-modal commission-history-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)onClose();}}>
  <div className="production-modal-heading"><h2 id={title}>Cuenta corriente{sellerName?` · ${sellerName}`:''}</h2><button type="button" className="production-modal-close" aria-label="Cerrar cuenta corriente" onClick={onClose}>×</button></div>
  {loading&&<p role="status">Cargando movimientos…</p>}{error&&<p role="alert" className="access-error">{error}</p>}
  {data&&!error&&<><p className="commission-statement-balance">Saldo pendiente <strong>{formatMoney(data.balance)}</strong></p>
   {Number(data.missing_rates)>0&&<p role="alert">Saldo parcial: hay ventas cobradas sin tarifa de comisión.</p>}
   {data.movements.length?<ol className="commission-statement-list">{data.movements.map(row=><li key={row.id}>
    <div className="commission-movement-heading"><strong>{row.kind==='commission'?`Comisión · venta #${row.sale_number}`:'Pago al vendedor'}</strong><span className={row.kind==='commission'?'commission-credit':'commission-debit'}>{row.kind==='commission'?'+':'−'} {formatMoney(String(row.amount).replace(/^-/,''))}</span></div>
    <small>{formatDateOnly(row.occurred_at)}</small>
    {row.kind==='commission'?<><p>{row.customer_name}</p><p>{row.items.map(item=>`${item.name} × ${item.units}`).join(' · ')}</p></>:<><p>{row.reference}</p><small>Pago del {formatDateOnly(row.effective_date)} · Registró {row.actor_name}</small></>}
    <div className="commission-running-balance"><span>Saldo</span><strong>{formatMoney(row.balance)}</strong></div>
   </li>)}</ol>:<p>Todavía no hay movimientos de comisiones.</p>}
   {Number(data.total_count)>20&&<nav className="commerce-pagination" aria-label="Páginas de cuenta corriente"><button type="button" disabled={loading||page===1} onClick={()=>change(page-1)}>Anterior</button><span>{page}</span><button type="button" disabled={loading||page*20>=Number(data.total_count)} onClick={()=>change(page+1)}>Siguiente</button></nav>}
  </>}
 </dialog>;
}
