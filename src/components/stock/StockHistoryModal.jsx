"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {stockHistory} from '@/app/admin/stock/actions';
import {formatDate} from '@/lib/commercial/format.mjs';
export default function StockHistoryModal({seller,onClose,inline=false}){
 const dialog=useRef(null),title=useId();
 const [page,setPage]=useState(1),[result,setResult]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{if(inline)return;const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;element.showModal();document.body.style.overflow='hidden';return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};},[inline]);
 useEffect(()=>{let active=true;stockHistory(seller.id,page).then(data=>{if(!active)return;if(data.error)setError(data.error);else setResult(data.rows);}).catch(()=>{if(active)setError('No pudimos cargar el historial. Cerrá y volvé a intentarlo.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[seller.id,page]);
 function change(next){setLoading(true);setError('');setPage(next);}
 const content=<>
  {!inline&&<div className="production-modal-heading"><h2 id={title}>Historial · {seller.name}</h2><button type="button" className="production-modal-close" aria-label="Cerrar historial" onClick={onClose}>×</button></div>}
  {loading?<p role="status">Cargando historial…</p>:error?<p role="alert" className="access-error">{error}</p>:!result?.length?<p>No hay movimientos para mostrar.</p>:<div className="commerce-table-wrap"><table className="commerce-table"><thead><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th>Paquetes</th><th>Saldo</th><th>Responsable</th><th>Motivo</th></tr></thead><tbody>{result.map(m=><tr key={m.id}><td>{formatDate(m.occurred_at)}</td><td>{m.product_name}</td><td>{{entry:'Entrada',correction:'Corrección',delivery:'Entrega'}[m.kind]||m.kind}</td><td>{m.delta>0?'+':''}{m.delta}</td><td>{m.balance_before} → {m.balance_after}</td><td>{m.actor_name}</td><td>{m.reason||'—'}</td></tr>)}</tbody></table></div>}
  <nav className="commerce-pagination" aria-label="Páginas del historial"><button type="button" disabled={loading||page===1} onClick={()=>change(page-1)}>Anterior</button><span>Página {page}</span><button type="button" disabled={loading||Boolean(error)||page*25>=Number(result?.[0]?.total_count??0)} onClick={()=>change(page+1)}>Siguiente</button></nav>
 </>;
 return inline?<section className="seller-stock-log" aria-label={`Movimientos de stock de ${seller.name}`}>{content}</section>:<dialog ref={dialog} className="production-modal stock-history-modal" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)onClose();}}>{content}</dialog>;
}
