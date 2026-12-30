"use client";
import {DispatchControls} from './DispatchHero';
import CustomerPriceTooltip from './CustomerPriceTooltip';
import {formatKg} from "@/lib/commercial/format.mjs";
import { formatDateOnly,formatDate } from "@/lib/commercial/format.mjs";
import DecimalInput from "@/components/commercial/DecimalInput";
import DateInput from "@/components/commercial/DateInput";

import {Fragment,useEffect,useId,useRef,useState} from "react";
import PanelIcon from "@/components/admin/PanelIcon";
import {saveDispatchRow,saveDispatchDelivery,deleteDispatch,deleteDispatchRow,loadDispatchDate,createDispatchOrderList,confirmDispatchOrder,saveDispatchCollection,unconfirmDispatchOrder} from "@/app/admin/dispatches/actions";
import {DESTINATIONS,dispatchDestinationOptions} from "@/lib/production/dispatch-validation.mjs";
import {dispatchRows} from '@/lib/production/dispatch-rows.mjs';
import {deliveryWeightWarning} from '@/lib/production/delivery-warning.mjs';
import {dispatchTotals} from "@/lib/production/dispatch-totals.mjs";
import {PORTIONING_ENABLED} from "@/lib/production/features.mjs";
const products=[["provolone","Provolone"],["parmesan","Parmesano"],["portion","Fraccionado"]].filter(([key])=>PORTIONING_ENABLED||key!=="portion");
const monthLabels=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function requestKey(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
function fields(record){
 const values={delivered:record?.delivered??false,dispatch_date:record?.dispatch_date??"",client:record?.destination==="customer"?record.customer_id:(record?.destination??"")};
 for(const [key] of products){values[`${key}_count`]=record?.[`${key}_count`]?String(record[`${key}_count`]):"";values[`${key}_kg`]=String(record?.[`${key}_kg`]??"");}
 return values;
}
function DispatchRow({initial,defaultDate,requestKey,customers,onRemove,onSaved,onPending,onDeleted,canEdit:allowEdit,canDeliver,canManage,canCollect}){
 const [record,setRecord]=useState(initial);
 const canEdit=allowEdit&&(!record?.delivered||canManage||canDeliver);
 const [editing,setEditing]=useState(!initial);
 const [values,setValues]=useState(()=>fields(initial??{dispatch_date:defaultDate}));
 const [pending,setPending]=useState(false);
 const [message,setMessage]=useState(null);
 const [blocked,setBlocked]=useState(false);
 useEffect(()=>{if(!message||message.error)return;const timer=setTimeout(()=>setMessage(null),2500);return ()=>clearTimeout(timer);},[message]);
 const dialog=useRef(null);
 useEffect(()=>{
  if(!editing)return;
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  function fitWidth(){const table=element.closest('.dispatch-sheet');if(table)element.style.width=`${table.getBoundingClientRect().width}px`;}
  fitWidth();window.addEventListener('resize',fitWidth);
  element.showModal();document.body.style.overflow="hidden";element.querySelector("select")?.focus();
  return ()=>{window.removeEventListener('resize',fitWidth);element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[editing]);
 function close(){
  if(pending)return;
  if(JSON.stringify(values)!==JSON.stringify(fields(record??{dispatch_date:defaultDate}))&&!window.confirm("¿Salir sin guardar los cambios?"))return;
  if(!record){onRemove?.();return;}
  setValues(fields(record));setEditing(false);setMessage(null);
 }
 async function toggleCollected(){
  if(!canCollect||!record||pending||blocked)return;
  const form=new FormData();form.set('id',record.id);form.set('version',String(record.version));
  if(!record.collected)form.set('collected','on');
  setPending(true);setMessage(null);onPending?.(1);
  try{
   const result=await saveDispatchCollection(form);
   if(result.error){setMessage({error:true,text:result.error});setBlocked(Boolean(result.reloadRequired));}
   else{setRecord(result.record);setValues(fields(result.record));onSaved?.(result.record);}
  }catch{setMessage({error:true,text:'No pudimos confirmar el cobro. Recargá para comprobar su estado.'});}
  finally{setPending(false);onPending?.(-1);}
 }
 async function confirmOrder(){
  if(!record||pending||blocked)return;
  if(!record.preparation&&!window.confirm('¿Devolver este pedido a preparación? Dejará de aparecer para Logística y Producción hasta confirmarlo nuevamente.'))return;
  const hasItems=products.some(([key])=>Number(record[key+'_count'])>0);
  if(record.preparation&&!hasItems&&!window.confirm(`¿Confirmás que ${record.customer_name} no pidió nada esta semana? Se retirará de esta lista.`))return;
  setPending(true);setMessage(null);onPending?.(1);
  try{
   const result=await (record.preparation?confirmDispatchOrder(record.id,record.version):unconfirmDispatchOrder(record.id,record.version,record.dispatch_date));
   if(result.error){setMessage({error:true,text:result.error});setBlocked(Boolean(result.reloadRequired));}
   else if(result.removed)onDeleted(record.id);
   else{setRecord(result.record);setValues(fields(result.record));onDeleted(record.id);onSaved(result.record);}
  }catch{setMessage({error:true,text:'No pudimos confirmar el pedido. Volvé a intentar.'});}
  finally{setPending(false);onPending?.(-1);}
 }
 const formId=`dispatch-${requestKey}`;
 const disabled=pending||blocked||!editing;
 const destination=Object.hasOwn(DESTINATIONS,values.client)&&values.client!=="customer"?values.client:"customer";
 const change=(key,value)=>{setValues(previous=>({...previous,[key]:value}));setMessage(null);};
 async function toggleDelivered(){
  if(!canDeliver||!record||pending||blocked||editing)return;
  const warning=!record.delivered&&deliveryWeightWarning(record);
  if(warning&&!window.confirm(warning))return;
  const form=new FormData();form.set('id',record.id);form.set('version',String(record.version));
  if(!record.delivered)form.set('delivered','on');
  setPending(true);setMessage(null);onPending?.(1);
  try{
   const result=await saveDispatchDelivery(form);
   if(result.error){setMessage({error:true,text:result.error});setBlocked(Boolean(result.reloadRequired));}
   else{setRecord(result.record);setValues(fields(result.record));onSaved?.(result.record,result.stockWarning);}
  }catch{setMessage({error:true,text:'No pudimos confirmar la entrega. Recargá para comprobar su estado.'});}
  finally{setPending(false);onPending?.(-1);}
 }
 async function remove(){
  if(pending||blocked)return;
  if(!record){onRemove?.();return;}
  if(!window.confirm("¿Eliminar esta fila del despacho?"))return;
  setPending(true);setMessage(null);onPending?.(1);
  try{
   const result=await deleteDispatchRow(record.id,record.version);
   if(result.error)setMessage({error:true,text:result.error});
   else{onDeleted(record.id,result.stockWarning);onRemove?.();}
  }catch{setMessage({error:true,text:"No pudimos confirmar la eliminación. Recargá para comprobar su estado."});}
  finally{setPending(false);onPending?.(-1);}
 }
 async function submit(event){
  event.preventDefault();if(disabled)return;
  const warning=canDeliver&&values.delivered&&deliveryWeightWarning({...record,...values});
  if(warning&&!window.confirm(warning))return;
  const form=new FormData(event.currentTarget);
  for(const [key] of products)if(!String(form.get(`${key}_count`)??"").trim())form.set(`${key}_count`,"0");
  setPending(true);setMessage(null);
  onPending?.(1);
  try{
   const result=await (canEdit?saveDispatchRow(form):saveDispatchDelivery(form));
   if(result.error){setMessage({error:true,text:result.error});setBlocked(Boolean(result.reloadRequired));}
   else{setRecord(result.record);setValues(fields(result.record));setEditing(false);setMessage({text:"Guardado"});onSaved?.(result.record,result.stockWarning);}
  }catch{setMessage({error:true,text:"No pudimos confirmar el guardado. Intentá nuevamente; se conserva lo escrito."});}
  finally{setPending(false);onPending?.(-1);}
 }
 return <tr aria-busy={pending} className={record?.preparation?"dispatch-preparation":canCollect&&record?.collected?"dispatch-collected":canDeliver&&record?.delivered?"dispatch-delivered":""}>
  {canManage&&<td className="dispatch-delivery-cell"><button type="button" className={`dispatch-delivery-tick${record&&!record.preparation?' is-validated':''}`} aria-label={record?.preparation?`Confirmar pedido de ${record.customer_name}`:'Desconfirmar pedido'} aria-pressed={Boolean(record&&!record.preparation)} disabled={!record||pending||blocked} onClick={confirmOrder}>{record&&!record.preparation?<PanelIcon name="check"/>:<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>}</button>{message?.error&&!editing&&<span role="alert" className="access-error">{message.text}</span>}</td>}
  {canDeliver&&<td className="dispatch-delivery-cell"><button type="button" className={`dispatch-delivery-tick${record?.delivered?' is-validated':''}`} aria-pressed={Boolean(record?.delivered)} aria-label={`${record?.delivered?'Marcar no entregado':'Marcar entregado'}: ${record?.customer_name??DESTINATIONS[record?.destination]??'Nueva fila'}`} title={record?.delivered?'Entregado':'Marcar entregado'} disabled={!record||pending||blocked||editing} onClick={toggleDelivered}>{record?.delivered?<PanelIcon name="check"/>:<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>}</button>{!editing&&message?.error&&<span role="alert" className="access-error">{message.text}</span>}</td>}
  {canCollect&&<td className="dispatch-delivery-cell"><button type="button" className={`dispatch-delivery-tick${record?.collected?' is-validated':''}`} aria-pressed={Boolean(record?.collected)} aria-label={`${record?.collected?'Marcar no cobrado':'Marcar cobrado'}: ${record?.customer_name??DESTINATIONS[record?.destination]??''}`} disabled={!record||pending||blocked} onClick={toggleCollected}>{record?.collected?<PanelIcon name="check"/>:<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>}</button>{message?.error&&<span role="alert" className="access-error">{message.text}</span>}</td>}
  <td className="dispatch-client-name">{(canManage||canCollect)&&record?.customer_id?<CustomerPriceTooltip name={record.customer_name} prices={customers.find(customer=>customer.id===record.customer_id)?.prices??{}}/>:record?.destination==="customer"?record.customer_name:DESTINATIONS[record?.destination]??"Nueva fila"}</td>
  {products.map(([key])=><ReadCells key={key} record={record} product={key}/>)}
  <td className="dispatch-edit-cell">{(canEdit||canDeliver)&&<button type="button" className="production-edit-button" aria-label="Editar fila" title="Editar" disabled={pending} onClick={()=>{setEditing(true);setMessage(null);}}><PanelIcon name="edit"/></button>}
  {editing&&<dialog ref={dialog} className="production-modal dispatch-modal dispatch-line-modal" aria-label="Editar despacho" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();}}>
   <div className="production-modal-heading"><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
   <form className="access-form production-modal-form" id={formId} onSubmit={submit}>
   <input type="hidden" name="preparation" value={record?.preparation?"1":"0"}/><input type="hidden" name="dispatch_date" value={values.dispatch_date}/>
   {!PORTIONING_ENABLED&&<><input type="hidden" name="portion_count" value={record?.portion_count??0}/><input type="hidden" name="portion_kg" value={record?.portion_kg??""}/></>}
   <input type="hidden" name="id" value={record?.id??""}/><input type="hidden" name="version" value={record?.version??""}/><input type="hidden" name="request_key" value={requestKey}/><input type="hidden" name="destination" value={destination}/><input type="hidden" name="customer_id" value={destination==="customer"?values.client:""}/>
   <fieldset disabled={disabled} className="dispatch-line-fields">
    <table className="dispatch-line-editor" style={{'--dispatch-product-count':products.length}}><caption className="commerce-visually-hidden">Editar una fila del despacho</caption><colgroup>{canDeliver&&<col className="dispatch-line-delivery"/>}<col className="dispatch-line-client"/>{products.map(([key])=><Fragment key={key}><col className="dispatch-line-units"/><col className="dispatch-line-weight"/></Fragment>)}</colgroup><thead><tr>{canDeliver&&<th rowSpan={2} scope="col"><span className="commerce-visually-hidden">Entregado</span></th>}<th rowSpan={2} scope="col">Cliente</th>{products.map(([key,label])=><th key={key} colSpan={2} scope="colgroup">{label}</th>)}</tr><tr>{products.map(([key])=><Fragment key={key}><th scope="col">{key==='portion'?'paq.':'un.'}</th><th scope="col">kg</th></Fragment>)}</tr></thead>
    <tbody><tr>{canDeliver&&<td className="dispatch-line-delivery-cell"><input type="hidden" name="delivered_present" value="1"/><input type="hidden" name="delivered" value={values.delivered?'on':''}/><button type="button" className={`dispatch-line-delivery-toggle${values.delivered?' is-validated':''}`} aria-label={values.delivered?'Marcar no entregado':'Marcar entregado'} aria-pressed={values.delivered} onClick={()=>change('delivered',!values.delivered)}>{values.delivered?<PanelIcon name="check"/>:<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>}</button></td>}<td><select aria-label="Cliente" disabled={!canEdit||record?.preparation} required value={values.client} onChange={event=>change("client",event.target.value)}><option value="">Elegí un cliente</option>{!canEdit&&record?.customer_id&&<option value={record.customer_id}>{record.customer_name}</option>}{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.id===record?.customer_id?record.customer_name:customer.name}</option>)}{dispatchDestinationOptions(record?.destination).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></td>
    {products.map(([key,label])=><Fragment key={key}><td><input disabled={!canEdit} aria-label={`${label}: ${key==='portion'?'paquetes':'unidades'}`} name={key+'_count'} inputMode="numeric" pattern="[0-9]*" maxLength={10} value={values[key+'_count']} onChange={event=>change(key+'_count',event.target.value)}/></td><td><DecimalInput disabled={!canEdit} aria-label={`${label}: kg`} name={key+'_kg'} inputMode="decimal" value={values[key+'_kg']} onChange={event=>change(key+'_kg',event.target.value)}/></td></Fragment>)}</tr></tbody></table>
   </fieldset>
   {message&&<p role={message.error?"alert":"status"}>{message.text}</p>}
   <div className="production-modal-actions modal-edit-actions">{canManage&&!record?.preparation&&<button type="button" className="production-modal-delete" aria-label={record?'Eliminar fila':'Quitar fila'} title={record?'Eliminar fila':'Quitar fila'} disabled={pending||blocked} onClick={remove}><PanelIcon name="delete"/></button>}<button type="button" className="production-modal-cancel" aria-label="Cancelar" title="Cancelar" disabled={pending} onClick={close}><PanelIcon name="close"/></button><button type="submit" aria-label={pending?'Guardando':'Guardar'} title="Guardar" disabled={disabled}><PanelIcon name="save"/></button></div>
   </form></dialog>}
  </td>
 </tr>;
}
function ModifiedWeight({value,change}){
 const id=useId(),button=useRef(null);
 const [position,setPosition]=useState({left:0,top:0});
 const who=change.modified_by??'Usuario no disponible';
 function place(){
  const rect=button.current.getBoundingClientRect();
  setPosition({left:Math.max(8,Math.min(rect.left,window.innerWidth-188)),top:rect.bottom+6,bottom:'auto'});
  if(rect.bottom+65>window.innerHeight)setPosition({left:Math.max(8,Math.min(rect.left,window.innerWidth-188)),top:'auto',bottom:window.innerHeight-rect.top+6});
 }
 return <><button ref={button} type="button" className="dispatch-modified-weight" popoverTarget={id} aria-label={`${value||'Sin peso'}, modificado por ${who}`} onClick={place}>{value||'—'}</button><div id={id} popover="auto" className="dispatch-weight-tooltip" style={position}><span>{who}</span><time dateTime={change.modified_at}>{formatDate(change.modified_at)}</time></div></>;
}
function ReadCells({record,product}){
 const number=value=>value==null||value===""?"":formatKg(value);
 const change=record?.weight_changes?.[product],value=number(record?.[product+"_kg"]);
 return <><td>{record?.[product+"_count"]||""}</td><td>{change?<ModifiedWeight value={value} change={change}/>:value}</td></>;
}
function DispatchGroup({date,dispatches,customers,onDeleted,expanded,canEdit,canDeliver,canManage,canCreate,canCollect}){
 const contentId=`dispatch-list-${date}`;
 const dateLabel=formatDateOnly(date);
 const [drafts,setDrafts]=useState([]);
 const saved=useRef(new Map(dispatches.filter(row=>!row.preparation).map(row=>[row.id,{id:row.id,version:row.version}])));
 const [pendingRows,setPendingRows]=useState(0);
 const [deleting,setDeleting]=useState(false);
 const [error,setError]=useState("");
 const [removedRows,setRemovedRows]=useState([]);
 const [totalRows,setTotalRows]=useState(dispatches);
 const [stockWarning,setStockWarning]=useState('');
 const totals=dispatchTotals(totalRows);
 const orderedRows=dispatchRows(dispatches,totalRows,drafts,removedRows);
 const onRowDeleted=(id,warning)=>{const old=totalRows.find(row=>row.id===id);setDrafts(previous=>previous.filter(key=>key!==(old?.request_key??id)));setStockWarning(warning??'');saved.current.delete(id);setRemovedRows(previous=>[...previous,id]);setTotalRows(previous=>previous.filter(row=>row.id!==id));};
 const onSaved=(row,warning)=>{setStockWarning(warning??'');if(!row.preparation)saved.current.set(row.id,{id:row.id,version:row.version});setTotalRows(previous=>[...previous.filter(value=>value.id!==row.id),row]);};
 async function remove(){
  if(deleting||pendingRows)return;
  if(!window.confirm(`¿Eliminar el despacho completo del ${formatDateOnly(date)}? Se retirarán todas sus filas de la planilla.`))return;
  setDeleting(true);setError("");
  try{
   const result=await deleteDispatch(date,[...saved.current.values()],totalRows.filter(row=>row.preparation).map(({id,version})=>({id,version})));
   if(result.error)setError(result.error);else onDeleted(result.stockWarning);
  }catch{setError("No pudimos confirmar la eliminación. Recargá la página para comprobar el estado.");}
  finally{setDeleting(false);}
 }
 return <section id={contentId} className="dispatch-group" hidden={!expanded} aria-label={dateLabel}>
  <div>
  {error&&<p role="alert" className="access-error">{error}</p>}
  {stockWarning&&<p role="alert" className="dairy-stock-warning">{stockWarning}</p>}
  <div className="commerce-table-wrap dispatch-sheet dispatch-compact-sheet" inert={deleting?true:undefined} role="region" aria-label={`Planilla del ${formatDateOnly(date)}`} tabIndex={0}><table className="commerce-table"><caption className="commerce-visually-hidden">{dateLabel}</caption><colgroup>{(canDeliver||canManage||canCollect)&&<col className="dispatch-delivery-column"/>}<col className="dispatch-customer-column"/>{products.map(([key])=><Fragment key={key}><col className="dispatch-units-column"/><col className="dispatch-weight-column"/></Fragment>)}<col className="dispatch-actions-column"/></colgroup><thead><tr>{(canDeliver||canManage||canCollect)&&<th rowSpan="2" scope="col" className="dispatch-delivery-cell"><span className="commerce-visually-hidden">{canManage?"Confirmar pedido":canCollect?"Cobrado":"Entregado"}</span></th>}<th rowSpan="2" scope="col">Cliente</th>{products.map(([key,label])=><th key={key} colSpan="2" scope="colgroup">{label}</th>)}<th rowSpan="2" scope="col" className={canCreate?"dispatch-add-cell":""}>{canCreate&&<button type="button" className="dispatch-add-row" aria-label="Agregar fila" title="Agregar fila" disabled={deleting} onClick={()=>setDrafts(previous=>[...previous,requestKey()])}>+</button>}</th></tr><tr>{products.map(([key])=><ProductHeaders key={key} portion={key==="portion"} sorted={key==="provolone"}/>)}</tr></thead>
  <tbody>{orderedRows.map(({key,initial})=><DispatchRow key={key} initial={initial} requestKey={key} defaultDate={date} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canCollect={canCollect} canManage={canManage} onSaved={onSaved} onDeleted={onRowDeleted} onPending={delta=>setPendingRows(value=>value+delta)} onRemove={initial?undefined:()=>setDrafts(previous=>previous.filter(value=>value!==key))}/>)}</tbody>
  <tfoot><tr>{(canDeliver||canManage||canCollect)&&<td className="dispatch-delivery-cell"/>}<th scope="row">Totales</th>{products.map(([key,label])=><TotalCells key={key} total={totals[key]} label={label}/>)}<td className={canManage?"dispatch-delete-cell":""}>{canManage&&<button type="button" className="table-icon-button dispatch-delete-icon" aria-label={deleting?"Eliminando despacho":"Eliminar despacho"} title="Eliminar despacho" disabled={deleting||pendingRows>0} onClick={remove}><PanelIcon name="delete"/></button>}</td></tr></tfoot></table></div>
  {products.some(([key])=>totals[key].pending)&&<p className="panel-muted">* Hay pesos pendientes. Se suman solo los kilos cargados.</p>}
  </div>
 </section>;
}
export default function DispatchTable({initialPage,customers,canEdit=false,canDeliver=false,canManage=false,canCreate=false,canCollect=false}){
 const [page,setPage]=useState(initialPage);
 const [loading,setLoading]=useState(false);
 const loadingRef=useRef(false);
 const [loadError,setLoadError]=useState('');
 const [operationWarning,setOperationWarning]=useState('');
 const [batchDate,setBatchDate]=useState("");
 const [creating,setCreating]=useState(false);
 const [notice,setNotice]=useState("");
 async function navigate(date=null){
  if(loadingRef.current)return false;
  loadingRef.current=true;setLoading(true);setLoadError('');setNotice('');
  try{
   const result=await loadDispatchDate(date);
   if(result.error){setLoadError(result.error);return false;}
   setPage(result.data);return true;
  }catch{setLoadError('No pudimos cargar el despacho. Volvé a intentar.');return false;}
  finally{loadingRef.current=false;setLoading(false);}
 }
 async function create(event){
  event.preventDefault();
  if(!batchDate||loading)return;
  setLoading(true);setLoadError('');
  try{const result=await createDispatchOrderList(batchDate);if(result.error)setLoadError(result.error);else{setPage(result.data);setCreating(false);}}
  catch{setLoadError('No pudimos crear la lista. Volvé a intentar.');}
  finally{setLoading(false);}
 }
 return <section className="dispatch-page" aria-label="Planilla de despachos">
  <DispatchControls><div className="dispatch-list-navigation">
   {page.date?<nav className="dispatch-date-navigation dispatch-date-pager" aria-label="Listas de pedidos por fecha"><span className="dispatch-previous-control"><button type="button" disabled={loading||!page.previous} aria-label="Despacho anterior" onClick={()=>navigate(page.previous)}><PanelIcon name="back"/></button>{canCollect&&page.pending_collection_date&&<button type="button" className="dispatch-collection-alert" disabled={loading} aria-label={`Hay cobros pendientes en fechas anteriores. Ir al ${formatDateOnly(page.pending_collection_date)}`} title={`Cobros pendientes: ${formatDateOnly(page.pending_collection_date)}`} onClick={()=>navigate(page.pending_collection_date)}>!</button>}</span><time className="dispatch-date-display" dateTime={page.date} aria-label={formatDateOnly(page.date)} aria-live="polite"><span>{monthLabels[Number(page.date.slice(5,7))-1]}</span><strong>{Number(page.date.slice(8,10))}</strong></time>{!page.next&&canCreate?<button type="button" className="dispatch-new-date" disabled={loading} onClick={()=>{setCreating(true);setNotice('');}}><PanelIcon name="back" className="dispatch-next-arrow"/><span>Nuevo</span></button>:<button type="button" disabled={loading||!page.next} aria-label="Despacho siguiente" onClick={()=>navigate(page.next)}><PanelIcon name="back" className="dispatch-next-arrow"/></button>}</nav>:canCreate&&<button type="button" className="dispatch-create-list-button" disabled={loading} onClick={()=>{setCreating(true);setNotice('');}}>Nuevo</button>}
  </div></DispatchControls>
  {creating&&<form className="dispatch-toolbar dispatch-create-form" onSubmit={create}><label>Fecha del despacho<DateInput required disabled={loading} value={batchDate} onChange={setBatchDate}/></label><button type="button" disabled={loading} onClick={()=>setCreating(false)}>Cancelar</button><button type="submit" disabled={loading}>Crear tabla</button></form>}
  {notice&&<p role="status">{notice}</p>}
  {operationWarning&&<p role="alert" className="dairy-stock-warning">{operationWarning}</p>}
  {loadError&&<p role="alert" className="access-error">{loadError}</p>}
  {page.weight_history_unavailable&&<p role="status" className="panel-muted">El detalle de modificaciones de peso no está disponible en este momento.</p>}
  <div className="dispatch-loading-container" aria-busy={loading}>
   {loading&&<p role="status" className="dispatch-loading-notice">Cargando despacho…</p>}
   <div inert={loading?true:undefined}>{page.date&&<DispatchGroup key={page.date} date={page.date} expanded dispatches={page.rows} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canCollect={canCollect} canManage={canManage} canCreate={canCreate} onDeleted={warning=>{setOperationWarning(warning??'');navigate();}}/>}</div>
  </div>
  {!page.date&&<p className="commerce-empty">Todavía no hay despachos. Creá el primero para comenzar.</p>}
 </section>;
}
function ProductHeaders({portion,sorted}){return <><th scope="col">{portion?"paq.":"un."}</th><th scope="col" aria-sort={sorted?'descending':undefined}>Kg</th></>;}
function TotalCells({total,label}){return <><td aria-label={`Total ${label}: unidades`}>{total.count}</td><td aria-label={`Total ${label}: kilos${total.pending?", con pesos pendientes":""}`}>{total.kg}{total.pending?" *":""}</td></>;}
