"use client";
import {useEffect,useId,useRef,useState} from 'react';
import DateInput from '@/components/commercial/DateInput';
import {formatDateOnly} from '@/lib/commercial/format.mjs';
import {saveDairyStock,loadDairyStock,classifyDairyStock} from '@/app/admin/dairy-stock/actions';

const origins={production:'Elaboración',dispatch:'Despacho',manual:'Manual'};
const statuses={included:'Aplicado',before:'Incluido en conteo inicial',pending:'Revisar corte',future:'Fecha futura'};
function units(value,signed=false){return new Intl.NumberFormat('es-UY',{signDisplay:signed?'exceptZero':'auto'}).format(BigInt(value));}
function requestKey(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
function StockModal({mode,today,onClose,onSaved}){
 const dialog=useRef(null),formRef=useRef(null),titleId=useId();
 const [key]=useState(requestKey),[pending,setPending]=useState(false),[error,setError]=useState(''),[blocked,setBlocked]=useState(false),[dirty,setDirty]=useState(false);
 const opening=mode==='opening';
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(!pending&&(!dirty||window.confirm('¿Salir sin guardar?')))onClose();}
 async function save(event){
  event.preventDefault();if(pending||blocked)return;
  const form=new FormData(formRef.current);
  if(opening&&!window.confirm('¿Registrar este conteo inicial? Las diferencias posteriores se registran como ajustes, sin reemplazar el conteo.'))return;
  setPending(true);setError('');
  try{const result=await saveDairyStock(mode,form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.data);}
  catch{setError('No pudimos confirmar el resultado. Actualizá la pantalla antes de intentar nuevamente.');setBlocked(true);}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={titleId}>{opening?'Conteo inicial':'Movimiento de stock'}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" onClick={close} disabled={pending}>×</button></div>
  {opening&&<p>Ingresá las hormas contadas. Los movimientos de ese día se revisan como anteriores o posteriores al conteo.</p>}
  <form ref={formRef} className="access-form dairy-stock-form" onSubmit={save} onChange={()=>setDirty(true)} aria-busy={pending}>
   <input type="hidden" name="request_key" value={key}/>
   <fieldset disabled={pending||blocked}>
    <label>Fecha<DateInput name="date" required defaultValue={today}/></label>
    {opening?<div className="commerce-form-row"><label>Hormas de Provo<input name="provolone" inputMode="numeric" pattern="[0-9]+" maxLength={10} required/></label><label>Hormas de Parme<input name="parmesan" inputMode="numeric" pattern="[0-9]+" maxLength={10} required/></label></div>:<>
     <label>Queso<select name="product" required><option value="provolone">Provo</option><option value="parmesan">Parme</option></select></label>
     <label>Movimiento<select name="direction" required><option value="in">Entrada</option><option value="out">Salida</option></select></label>
     <label>Hormas<input name="quantity" inputMode="numeric" pattern="[0-9]+" maxLength={10} required/></label>
     <label>Motivo<textarea className="production-comment-input" name="reason" minLength={3} maxLength={500} rows={3} required/></label>
    </>}
   </fieldset>
   {error&&<p role="alert" className="access-error">{error}</p>}
   <button type="submit" disabled={pending||blocked}>{pending?'Guardando…':'Guardar'}</button>
  </form>
 </dialog>;
}

export default function DairyStock({initial,today}){
 const [data,setData]=useState(initial),[history,setHistory]=useState(initial.movements),[hasMore,setHasMore]=useState(initial.movements.length===50);
 const [modal,setModal]=useState(null),[pending,setPending]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2500);return()=>clearTimeout(timer);},[notice]);
 function apply(next){setData(next);setHistory(next.movements);setHasMore(next.movements.length===50);}
 async function refresh(more=false){
  if(pending)return;setPending(true);setError('');
  try{const result=await loadDairyStock(more?history.at(-1)?.id:null);if(result.error)setError(result.error);else if(more){setData(result.data);setHistory(previous=>[...previous,...result.data.movements.filter(row=>!previous.some(item=>item.id===row.id))]);setHasMore(result.data.movements.length===50);}else apply(result.data);}
  catch{setError('No pudimos actualizar el stock. Volvé a intentar.');}finally{setPending(false);}
 }
 async function classify(row,after){
  if(pending||row.after_count===after)return;
  if(row.after_count!==null&&!window.confirm('¿Corregir la relación de este movimiento con el conteo inicial? Se actualizará el saldo.'))return;
  setPending(true);setError('');
  try{const result=await classifyDairyStock(row.source_type,row.source_id,after,row.version);if(result.error)setError(result.error);else{apply(result.data);setNotice('Corte actualizado');}}
  catch{setError('No pudimos confirmar el cambio. Actualizá la pantalla.');}finally{setPending(false);}
 }
 const negative=data.opening&&(BigInt(data.provolone)<0n||BigInt(data.parmesan)<0n);
 return <section aria-label="Cuenta corriente de stock quesería">
  <div className="dispatch-toolbar dispatch-page-heading"><div className="panel-page-heading"><h1>Stock quesería</h1></div><button type="button" disabled={pending} onClick={()=>setModal(data.opening?'adjustment':'opening')}>{data.opening?'Agregar movimiento':'Cargar conteo inicial'}</button></div>
  <div className="dairy-stock-summary">{[['provolone','Provo'],['parmesan','Parme']].map(([key,label])=><article className="dashboard-card" key={key}><h2>{label}</h2><strong>{data[key]===null?'Sin conteo':units(data[key])}</strong><p>Hormas{data.pending_count>0?' · saldo provisional':''}</p></article>)}</div>
  {!data.opening&&<p className="dairy-stock-warning">Falta el conteo inicial. Las elaboraciones y los despachos se registran, pero todavía no hay un saldo de cámara calculado.</p>}
  {negative&&<p role="alert" className="dairy-stock-warning">Hay stock negativo. El movimiento se registró; revisá entradas pendientes o cargá el ajuste correspondiente.</p>}
  {data.pending_count>0&&<p role="alert" className="dairy-stock-warning">Hay {data.pending_count} movimiento(s) del día del conteo por revisar. Indicá si ocurrieron antes o después. Hasta entonces no se incluyen en el saldo.</p>}
  {data.opening&&<p className="panel-muted">Conteo inicial del {formatDateOnly(data.opening.date)}: Provo {units(data.opening.provolone)} · Parme {units(data.opening.parmesan)}. Las fechas anteriores no afectan el saldo, aunque se carguen después.</p>}
  {error&&<p role="alert" className="access-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {data.cutoff.length>0&&<details className="dairy-stock-cutoff" open={data.pending_count>0}><summary>Movimientos del día del conteo</summary><ul>{data.cutoff.map(row=><li key={row.source_type+row.source_id}>
   <div><strong>{origins[row.source_type]}{row.destination?` · ${row.destination}`:''}</strong><p>Provo {units(row.provolone_delta,true)} · Parme {units(row.parmesan_delta,true)}</p></div>
   <div className="dairy-stock-decisions"><button type="button" aria-pressed={row.after_count===false} disabled={pending} onClick={()=>classify(row,false)}>Antes del conteo</button><button type="button" aria-pressed={row.after_count===true} disabled={pending} onClick={()=>classify(row,true)}>Después del conteo</button></div>
  </li>)}</ul></details>}
  {data.opening&&<><div className="dispatch-toolbar dairy-stock-history-heading"><h2>Movimientos</h2><button type="button" disabled={pending} onClick={()=>refresh()}>Actualizar</button></div>
   <div className="commerce-table-wrap dairy-stock-history"><table className="commerce-table"><thead><tr><th scope="col">Fecha</th><th scope="col">Origen / motivo</th><th scope="col">Provo</th><th scope="col">Parme</th><th scope="col">Responsable</th><th scope="col">Estado</th></tr></thead><tbody>{history.map(row=><tr key={row.id} className={row.inclusion==='included'?'':'dairy-stock-excluded'}><td>{formatDateOnly(row.effective_date)}</td><td><strong>{origins[row.source_type]}{row.destination?` · ${row.destination}`:''}</strong><div>{row.reason}</div></td><td>{units(row.provolone_delta,true)}</td><td>{units(row.parmesan_delta,true)}</td><td>{row.actor_name??'—'}</td><td>{statuses[row.inclusion]??'Pendiente'}</td></tr>)}</tbody></table></div>
   {!history.length&&<p>No hay movimientos desde el conteo inicial.</p>}
   {hasMore&&<button type="button" disabled={pending} onClick={()=>refresh(true)}>Ver movimientos anteriores</button>}
   <p className="panel-muted">Las correcciones quedan como reversión y nuevo movimiento. Los ajustes manuales se rectifican con otro movimiento y su motivo.</p>
  </>}
  {modal&&<StockModal mode={modal} today={today} onClose={()=>setModal(null)} onSaved={next=>{apply(next);setModal(null);setNotice('Guardado');}}/>}
 </section>;
}
