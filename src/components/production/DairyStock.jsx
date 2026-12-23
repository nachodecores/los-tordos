"use client";
import {StockCarouselContext,useStockDisclosure} from "@/components/admin/StockCarouselContext";

import {useContext,useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import DateInput from '@/components/commercial/DateInput';
import {formatDateOnly} from '@/lib/commercial/format.mjs';
import UserAvatar from '@/components/admin/UserAvatar';
import PanelIcon from '@/components/admin/PanelIcon';
import CheeseQuantities from './CheeseQuantities';
import {stockCorrectionNote} from '@/lib/production/stock-corrections.mjs';
import {saveDairyStock,loadDairyStock,classifyDairyStock} from '@/app/admin/dairy-stock/actions';

const origins={production:'Elaboración',dispatch:'Despacho',manual:'Manual',opening:'Conteo inicial',verification:'Stock validado'};
function units(value,signed=false){return new Intl.NumberFormat('es-UY',{signDisplay:signed?'exceptZero':'auto'}).format(BigInt(value));}
const initialCountNote='Conteo inicial hecho por Lucas el viernes 4/12/26. Parme 179 y provo 67, de los cuales 6 eran para fundición o consumo. La elaboración de ese mismo día no está incluída.';
function MovementInfo({text,label,cutoff,pending,onClassify,triggerLabel}){
 const [open,setOpen]=useState(false),[position,setPosition]=useState({top:0,left:0});
 const container=useRef(null),popup=useRef(null),id=useId();
 const [portalTarget,setPortalTarget]=useState(null);
 useLayoutEffect(()=>{
  if(!open)return;
  const rect=container.current.getBoundingClientRect(),box=popup.current.getBoundingClientRect();
  const left=Math.max(12,Math.min(window.innerWidth-box.width-12,rect.left));
  const below=rect.bottom+8;
  const top=below+box.height<=window.innerHeight-12?below:Math.max(12,rect.top-box.height-8);
  setPosition({top,left});
  popup.current.focus({preventScroll:true});
  function outside(event){if(!container.current?.contains(event.target)&&!popup.current?.contains(event.target))setOpen(false);}
  function escape(event){if(event.key==='Escape'){setOpen(false);container.current?.querySelector('button')?.focus();}}
  function scroll(event){if(!popup.current?.contains(event.target))setOpen(false);}
  function resize(){setOpen(false);}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize);};
 },[open]);
 return <span className="stock-movement-info" ref={container}>
  <button type="button" className={triggerLabel?'stock-review-button':'stock-info-button'} aria-label={triggerLabel??`Información: ${label}`} aria-expanded={open} aria-controls={id} onClick={()=>{setPortalTarget(container.current?.closest('dialog')??document.body);setOpen(value=>!value);}}>{triggerLabel??<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7" r=".8" fill="currentColor" stroke="none"/></svg>}</button>
  {open&&portalTarget&&createPortal(<div id={id} ref={popup} className="stock-info-popup" role="note" tabIndex={-1} style={position}>
   {text&&<p>{text}</p>}
   {cutoff&&<div className="stock-info-cutoff"><p>Movimiento del día del conteo. ¿Ocurrió antes o después?</p><div className="dairy-stock-decisions"><button type="button" aria-pressed={cutoff.after_count===false} disabled={pending} onClick={()=>onClassify(cutoff,false)}>Antes del conteo</button><button type="button" aria-pressed={cutoff.after_count===true} disabled={pending} onClick={()=>onClassify(cutoff,true)}>Después del conteo</button></div></div>}
  </div>,portalTarget)}
 </span>;
}
function requestKey(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
function StockModal({mode,today,stock,onClose,onSaved}){
 const dialog=useRef(null),formRef=useRef(null),titleId=useId();
 const [key]=useState(requestKey),[pending,setPending]=useState(false),[error,setError]=useState(''),[blocked,setBlocked]=useState(false),[dirty,setDirty]=useState(false);
 const opening=mode==='opening';
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(!pending&&(!dirty||window.confirm('¿Salir sin guardar?')))onClose();}
 async function verify(){
  if(pending||blocked)return;
  if(dirty&&!window.confirm('¿Validar el saldo teórico y descartar el movimiento sin guardar?'))return;
  const form=new FormData();form.set('request_key',key);form.set('date',today);
  form.set('provolone',stock.provolone);form.set('parmesan',stock.parmesan);
  setPending(true);setError('');
  try{const result=await saveDairyStock('verification',form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.data);}
  catch{setError('No pudimos confirmar la validación. Actualizá la pantalla antes de intentar nuevamente.');setBlocked(true);}
  finally{setPending(false);}
 }
 async function save(event){
  event.preventDefault();if(pending||blocked)return;
  const form=new FormData(formRef.current);
  if(opening&&!window.confirm('¿Registrar este conteo inicial? Las diferencias posteriores se registran como ajustes, sin reemplazar el conteo.'))return;
  setPending(true);setError('');
  try{const result=await saveDairyStock(mode,form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.data);}
  catch{setError('No pudimos confirmar el resultado. Actualizá la pantalla antes de intentar nuevamente.');setBlocked(true);}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal dairy-stock-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={titleId}>{opening?'Conteo inicial':'Movimiento de stock'}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" onClick={close} disabled={pending}>×</button></div>
  {!opening&&<div className="stock-verification"><p>Saldo teórico: <strong>Provo {units(stock.provolone)} · Parme {units(stock.parmesan)}</strong><small>Incluye salmuera.</small></p><button type="button" disabled={pending||blocked||stock.pending_count>0} onClick={verify}>Confirmar saldo teórico</button></div>}
  {opening&&<p>Ingresá las hormas contadas. Los movimientos de ese día se revisan como anteriores o posteriores al conteo.</p>}
  <form ref={formRef} className="access-form dairy-stock-form" onSubmit={save} onChange={()=>setDirty(true)} aria-busy={pending}>
   <input type="hidden" name="request_key" value={key}/>
   <fieldset disabled={pending||blocked}>
    <div className="commerce-form-row"><label>Fecha<DateInput name="date" required defaultValue={today}/></label>{!opening&&<label>Movimiento<select name="direction" required><option value="in">Entrada</option><option value="out">Salida</option></select></label>}</div>
    <div className="commerce-form-row"><label>Provo (un.)<input name="provolone" inputMode="numeric" pattern="[0-9]+" maxLength={10} required={opening}/></label><label>Parme (un.)<input name="parmesan" inputMode="numeric" pattern="[0-9]+" maxLength={10} required={opening}/></label></div>
    {!opening&&<label>Motivo<textarea className="production-comment-input" name="reason" minLength={3} maxLength={500} rows={2} required/></label>}
   </fieldset>
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions"><button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><span aria-hidden="true">×</span>Cancelar</button><button type="submit" disabled={pending||blocked}>{pending?'Guardando…':'Guardar'}</button></div>
  </form>
 </dialog>;
}

export default function DairyStock({initial,today,canManage=true,onDataChange}){
 const carousel=useContext(StockCarouselContext);
 const [data,setData]=useState(initial),[history,setHistory]=useState(initial.movements),[hasMore,setHasMore]=useState(initial.movements.length===50);
 const [modal,setModal]=useState(null),[pending,setPending]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [historyOpen,setHistoryOpen]=useStockDisclosure('stock'),historyId=useId();
 const [historyLoaded,setHistoryLoaded]=useState(initial.history_loaded!==false);
 const [historyPage,setHistoryPage]=useState(0);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2500);return()=>clearTimeout(timer);},[notice]);
 function apply(next){setData(next);onDataChange?.(next);setHistory(next.movements);setHasMore(next.movements.length===50);setHistoryPage(0);setHistoryLoaded(next.history_loaded!==false);}
 async function toggleHistory(){
  if(!canManage||pending)return;
  if(historyOpen){setHistoryOpen(false);return;}
  if(historyLoaded){setHistoryOpen(true);return;}
  setPending(true);setError('');
  try{const result=await loadDairyStock();if(result.error)setError(result.error);else{apply(result.data);setHistoryOpen(true);}}
  catch{setError('No pudimos cargar los movimientos. Volvé a intentar.');}
  finally{setPending(false);}
 }
 async function loadEarlier(){
  if(pending||!hasMore)return;setPending(true);setError('');
  try{
   const result=await loadDairyStock(history.at(-1)?.id);
   if(result.error)setError(result.error);
   else{setData(result.data);setHistory(previous=>[...previous,...result.data.movements.filter(row=>!previous.some(item=>item.id===row.id))]);setHasMore(result.data.movements.length===50);setHistoryPage(page=>page+1);}
  }catch{setError('No pudimos cargar los movimientos anteriores. Volvé a intentar.');}finally{setPending(false);}
 }
 async function classify(row,after){
  if(pending||row.after_count===after)return;
  if(row.after_count!==null&&!window.confirm('¿Corregir la relación de este movimiento con el conteo inicial? Se actualizará el saldo.'))return;
  setPending(true);setError('');
  try{const result=await classifyDairyStock(row.source_type,row.source_id,after,row.version);if(result.error)setError(result.error);else{apply(result.data);setNotice('Corte actualizado');}}
  catch{setError('No pudimos confirmar el cambio. Actualizá la pantalla.');}finally{setPending(false);}
 }
 const stockValues=Object.fromEntries(['provolone','parmesan'].map(key=>[key,data[key]===null?null:units(BigInt(data[key])-BigInt(data.brine?.[key]??0))]));
 const brineNotes=Object.fromEntries(['provolone','parmesan'].map(key=>[key,BigInt(data.brine?.[key]??0)>0n?`(+ ${units(data.brine[key])} en salmuera)`:null]));
 const negative=data.opening&&(BigInt(data.provolone)<0n||BigInt(data.parmesan)<0n);
 // La apertura ya forma parte del saldo. Esta fila solo la representa en el historial,
 // y aparece una única vez, al terminar de cargar los movimientos anteriores.
 const openingRow=data.opening?{id:'opening',effective_date:data.opening.date,source_type:'opening',provolone_delta:String(data.opening.provolone),parmesan_delta:String(data.opening.parmesan),reason:'Stock al inicio del registro',actor_name:null,inclusion:'opening'}:null;
 const movements=openingRow&&!hasMore?[...history,openingRow]:history;
 const visibleMovements=movements.slice(historyPage*10,(historyPage+1)*10);
 const hasNextPage=(historyPage+1)*10<movements.length||hasMore;
 function nextHistoryPage(){if((historyPage+1)*10<movements.length)setHistoryPage(page=>page+1);else loadEarlier();}
 const historyContent=canManage?<>
  {data.opening&&<div className="dispatch-toolbar dairy-stock-history-heading"><h2><button type="button" className="stock-history-toggle" aria-expanded={historyOpen} aria-controls={historyId} disabled={pending} onClick={toggleHistory}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg><span>Últimos movimientos de stock</span></button></h2>{canManage&&historyOpen&&<div className="dairy-stock-history-actions"><button type="button" disabled={pending} onClick={()=>setModal('adjustment')}>Agregar movimiento</button></div>}</div>}
  {data.opening&&<>
   <div id={historyId} aria-hidden={!historyOpen} inert={!historyOpen} className={`stock-animated-details${historyOpen?" is-open":""}`}><div className="stock-animated-details-inner">
   <div className="commerce-table-wrap dairy-stock-history"><table className="commerce-table"><colgroup><col className="stock-date-column"/><col className="stock-origin-column"/><col className="stock-count-column"/><col className="stock-count-column"/><col className="stock-actor-column"/></colgroup><thead><tr><th scope="col">Fecha</th><th scope="col">Origen / motivo</th><th scope="col">Provo</th><th scope="col">Parme</th><th scope="col" className="stock-actor-cell"><span className="commerce-visually-hidden">Responsable</span><PanelIcon name="account"/></th></tr></thead><tbody><tr className="stock-current-total"><th scope="row" colSpan={2}>Stock teórico actual</th><td>{units(data.provolone)}</td><td>{units(data.parmesan)}</td><td>—</td></tr>{visibleMovements.map(row=>{
    const cutoff=canManage&&row.effective_date===data.opening.date&&row.leg!=='reversal'?data.cutoff.find(item=>item.source_type===row.source_type&&item.source_id===row.source_id):null;
    const label=origins[row.source_type]+(row.destination?` · ${row.destination}`:'');
    const baseComment=row.source_type==='opening'?initialCountNote:row.source_type==='production'&&row.leg!=='reversal'?row.comment??null:row.comment!==undefined?row.comment:row.reason;
    const comment=[baseComment,stockCorrectionNote(row.corrections)].filter(Boolean).join('\n');
    return <tr key={row.id} className={row.source_type==='verification'?'dairy-stock-verified':row.inclusion==='opening'?'dairy-stock-opening':row.inclusion==='included'?'':'dairy-stock-excluded'}><td>{formatDateOnly(row.effective_date)}</td><td><div className="stock-movement-label"><strong>{label}</strong>{comment!=null&&String(comment).trim()!==''&&<MovementInfo text={comment} label={`${label} del ${formatDateOnly(row.effective_date)}`} cutoff={cutoff} pending={pending} onClassify={classify}/>}</div></td><td>{row.source_type==='verification'?units(row.verified_provolone):units(row.provolone_delta,true)}</td><td>{row.source_type==='verification'?units(row.verified_parmesan):units(row.parmesan_delta,true)}</td><td className="stock-actor-cell"><UserAvatar name={row.actor_name}/></td></tr>;
   })}</tbody></table></div>
   <nav className="commerce-pagination" aria-label="Páginas de movimientos de stock"><button type="button" disabled={pending||historyPage===0} onClick={()=>setHistoryPage(page=>page-1)}>Anterior</button><span>Página {historyPage+1}</span><button type="button" disabled={pending||!hasNextPage} onClick={nextHistoryPage}>Siguiente</button></nav>
   </div></div>
  </>}
 </>:null;
 return <section id="stock" aria-label="Cuenta corriente de stock quesería">
  <div className="dispatch-toolbar dispatch-page-heading stock-section-heading"><div className="panel-page-heading"><h1 aria-label="STOCK"><svg className="stock-title-lettering" viewBox="0 0 400 100" aria-hidden="true" focusable="false"><text x="400" y="100" textAnchor="end" fontSize="94" letterSpacing="-7">STOCK</text></svg></h1></div>{canManage&&!data.opening&&<button type="button" disabled={pending} onClick={()=>setModal('opening')}>Cargar conteo inicial</button>}</div>
  <div className="dairy-stock-visuals dairy-cheese-panel-compact"><div className="dairy-stock-current-label">ACTUAL</div><CheeseQuantities values={stockValues} notes={brineNotes} fallback="Sin conteo" provisional={data.pending_count>0}/></div>
  {carousel?(carousel.detailsTarget?createPortal(historyContent,carousel.detailsTarget):null):historyContent}
  {!data.opening&&<p className="dairy-stock-warning">Falta el conteo inicial. Las elaboraciones y los despachos se registran, pero todavía no hay un saldo de cámara calculado.</p>}
  {negative&&<p role="alert" className="dairy-stock-warning">Hay stock negativo. El movimiento se registró; revisá entradas pendientes o cargá el ajuste correspondiente.</p>}
  {data.pending_count>0&&<div className="dairy-stock-warning"><p role="alert">Hay {data.pending_count} movimiento(s) del día del conteo por revisar. Hasta entonces no se incluyen en el saldo.</p>{canManage&&<div className="stock-cutoff-review">{data.cutoff.filter(row=>row.after_count===null).map((row,index)=><MovementInfo key={row.source_type+row.source_id} triggerLabel={`Revisar ${origins[row.source_type].toLowerCase()} ${index+1}`} cutoff={row} pending={pending} onClassify={classify}/>)}</div>}</div>}
  {error&&<p role="alert" className="access-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {canManage&&modal&&<StockModal mode={modal} today={today} stock={data} onClose={()=>setModal(null)} onSaved={next=>{apply(next);setHistoryOpen(true);setModal(null);setNotice('Guardado');}}/>}
 </section>;
}
