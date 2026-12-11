"use client";
import Image from "next/image";
import {formatKg} from "@/lib/commercial/format.mjs";
import { formatDateOnly } from "@/lib/commercial/format.mjs";
import DecimalInput from "@/components/commercial/DecimalInput";
import DateInput from "@/components/commercial/DateInput";

import {Fragment,useEffect,useId,useRef,useState} from "react";
import PanelIcon from "@/components/admin/PanelIcon";
import {saveDispatchRow,saveDispatchDelivery,deleteDispatch,deleteDispatchRow} from "@/app/admin/dispatches/actions";
import {DESTINATIONS,dispatchDestinationOptions} from "@/lib/production/dispatch-validation.mjs";
import {dispatchRows} from '@/lib/production/dispatch-rows.mjs';
import {deliveryWeightWarning} from '@/lib/production/delivery-warning.mjs';
import {dispatchTotals} from "@/lib/production/dispatch-totals.mjs";
import {PORTIONING_ENABLED} from "@/lib/production/features.mjs";
const products=[["provolone","Provolone"],["parmesan","Parmesano"],["portion","Fraccionado"]].filter(([key])=>PORTIONING_ENABLED||key!=="portion");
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
function DispatchRow({initial,defaultDate,requestKey,customers,onRemove,onSaved,onPending,onDeleted,canEdit,canDeliver,canManage}){
 const [record,setRecord]=useState(initial);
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
  element.showModal();document.body.style.overflow="hidden";element.querySelector("select")?.focus();
  return ()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[editing]);
 function close(){
  if(pending)return;
  if(JSON.stringify(values)!==JSON.stringify(fields(record??{dispatch_date:defaultDate}))&&!window.confirm("¿Salir sin guardar los cambios?"))return;
  if(!record){onRemove?.();return;}
  setValues(fields(record));setEditing(false);setMessage(null);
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
 return <tr aria-busy={pending} className={record?.delivered?"dispatch-delivered":""}>
  {canDeliver&&<td className="dispatch-delivery-cell"><button type="button" className={`dispatch-delivery-tick${record?.delivered?' is-validated':''}`} aria-pressed={Boolean(record?.delivered)} aria-label={`${record?.delivered?'Marcar no entregado':'Marcar entregado'}: ${record?.customer_name??DESTINATIONS[record?.destination]??'Nueva fila'}`} title={record?.delivered?'Entregado':'Marcar entregado'} disabled={!record||pending||blocked||editing} onClick={toggleDelivered}><PanelIcon name="check"/></button>{!editing&&message?.error&&<span role="alert" className="access-error">{message.text}</span>}</td>}
  <td className="dispatch-client-name">{record?.destination==="customer"?record.customer_name:DESTINATIONS[record?.destination]??"Nueva fila"}</td>
  {products.map(([key])=><ReadCells key={key} record={record} product={key}/>)}
  <td className="dispatch-edit-cell"><button type="button" className="production-edit-button" aria-label="Editar fila" title="Editar" disabled={pending} onClick={()=>{setEditing(true);setMessage(null);}}><PanelIcon name="edit"/></button>
  {editing&&<dialog ref={dialog} className="production-modal dispatch-modal" aria-label="Editar despacho" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();}}>
   <div className="production-modal-heading"><span>{formatDateOnly(values.dispatch_date)}</span><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
   <form className="access-form production-modal-form" id={formId} onSubmit={submit}>
   <input type="hidden" name="dispatch_date" value={values.dispatch_date}/>
   {!PORTIONING_ENABLED&&<><input type="hidden" name="portion_count" value={record?.portion_count??0}/><input type="hidden" name="portion_kg" value={record?.portion_kg??""}/></>}
   <input type="hidden" name="id" value={record?.id??""}/><input type="hidden" name="version" value={record?.version??""}/><input type="hidden" name="request_key" value={requestKey}/><input type="hidden" name="destination" value={destination}/><input type="hidden" name="customer_id" value={destination==="customer"?values.client:""}/>
   <fieldset disabled={disabled||!canEdit}><label>Cliente<select required value={values.client} onChange={event=>change("client",event.target.value)}><option value="">Elegí un cliente</option>{!canEdit&&record?.customer_id&&<option value={record.customer_id}>{record.customer_name}</option>}{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.id===record?.customer_id?record.customer_name:customer.name}</option>)}{dispatchDestinationOptions(record?.destination).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   {products.map(([key,label])=><fieldset key={key} className="production-modal-counts"><legend>{label}</legend><div className="commerce-form-row"><label>{key==="portion"?"Paquetes":"un."}<input name={key+"_count"} inputMode="numeric" pattern="[0-9]*" maxLength={10} value={values[key+"_count"]} onChange={event=>change(key+"_count",event.target.value)}/></label><label>Kg<DecimalInput name={key+"_kg"} inputMode="decimal" value={values[key+"_kg"]} onChange={event=>change(key+"_kg",event.target.value)}/></label></div></fieldset>)}</fieldset>
   {canDeliver&&<label className="dispatch-delivery-check"><input type="hidden" name="delivered_present" value="1"/><input type="checkbox" name="delivered" checked={values.delivered} disabled={disabled} onChange={event=>change("delivered",event.target.checked)}/>Entregado</label>}
   {message&&<p role={message.error?"alert":"status"}>{message.text}</p>}
   <div className="production-modal-actions modal-edit-actions">{canManage&&<button type="button" className="production-modal-delete" disabled={pending||blocked} onClick={remove}><PanelIcon name="delete"/>{record?"Eliminar":"Quitar"}</button>}<button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={disabled}><PanelIcon name="save"/>{pending?"Procesando…":"Guardar"}</button></div>
   </form></dialog>}
  </td>
 </tr>;
}
function ReadCells({record,product}){
 const number=value=>value==null||value===""?"":formatKg(value);
 return <><td>{record?.[product+"_count"]||""}</td><td>{number(record?.[product+"_kg"])}</td></>;
}
function DispatchGroup({date,dispatches,customers,onDeleted,expanded,onToggle,canEdit,canDeliver,canManage,canCreate}){
 const contentId=useId();
 const dateLabel=formatDateOnly(date);
 const [drafts,setDrafts]=useState(()=>dispatches.length?[]:[requestKey()]);
 const saved=useRef(new Map(dispatches.map(row=>[row.id,{id:row.id,version:row.version}])));
 const [pendingRows,setPendingRows]=useState(0);
 const [deleting,setDeleting]=useState(false);
 const [error,setError]=useState("");
 const [removedRows,setRemovedRows]=useState([]);
 const [totalRows,setTotalRows]=useState(dispatches);
 const [stockWarning,setStockWarning]=useState('');
 const totals=dispatchTotals(totalRows);
 const orderedRows=dispatchRows(dispatches,totalRows,drafts,removedRows);
 const onRowDeleted=(id,warning)=>{setStockWarning(warning??'');saved.current.delete(id);setRemovedRows(previous=>[...previous,id]);setTotalRows(previous=>previous.filter(row=>row.id!==id));};
 const onSaved=(row,warning)=>{setStockWarning(warning??'');saved.current.set(row.id,{id:row.id,version:row.version});setTotalRows(previous=>[...previous.filter(value=>value.id!==row.id),row]);};
 async function remove(){
  if(deleting||pendingRows)return;
  if(!window.confirm(`¿Eliminar el despacho completo del ${formatDateOnly(date)}? Se retirarán todas sus filas de la planilla.`))return;
  setDeleting(true);setError("");
  try{
   const result=await deleteDispatch(date,[...saved.current.values()]);
   if(result.error)setError(result.error);else onDeleted(result.stockWarning);
  }catch{setError("No pudimos confirmar la eliminación. Recargá la página para comprobar el estado.");}
  finally{setDeleting(false);}
 }
 return <section className={`dispatch-group${expanded?"":" dispatch-group-collapsed"}`} aria-label={dateLabel}>
  <div className="dispatch-group-heading"><h2><button type="button" className="dispatch-toggle" aria-expanded={expanded} aria-controls={contentId} onClick={onToggle}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="dispatch-chevron"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>{dateLabel}</button></h2></div>
  <div id={contentId} hidden={!expanded}>
  {error&&<p role="alert" className="access-error">{error}</p>}
  {stockWarning&&<p role="alert" className="dairy-stock-warning">{stockWarning}</p>}
  <div className="commerce-table-wrap dispatch-sheet dispatch-compact-sheet" inert={deleting?true:undefined} role="region" aria-label={`Planilla del ${formatDateOnly(date)}`} tabIndex={0}><table className="commerce-table"><caption className="commerce-visually-hidden">{dateLabel}</caption><colgroup>{canDeliver&&<col className="dispatch-delivery-column"/>}<col className="dispatch-customer-column"/>{products.map(([key])=><Fragment key={key}><col className="dispatch-units-column"/><col className="dispatch-weight-column"/></Fragment>)}<col className="dispatch-actions-column"/></colgroup><thead><tr>{canDeliver&&<th rowSpan="2" scope="col" className="dispatch-delivery-cell"><span className="commerce-visually-hidden">Entregado</span></th>}<th rowSpan="2" scope="col">Cliente</th>{products.map(([key,label])=><th key={key} colSpan="2" scope="colgroup">{label}</th>)}<th rowSpan="2" scope="col" className={canManage?"dispatch-delete-cell":""}>{canManage&&<button type="button" className="table-icon-button dispatch-delete-icon" aria-label={deleting?"Eliminando despacho":"Eliminar despacho"} title="Eliminar despacho" disabled={deleting||pendingRows>0} onClick={remove}><PanelIcon name="delete"/></button>}</th></tr><tr>{products.map(([key])=><ProductHeaders key={key} portion={key==="portion"} sorted={key==="provolone"}/>)}</tr></thead>
  <tbody>{orderedRows.map(({key,initial})=><DispatchRow key={key} initial={initial} requestKey={key} defaultDate={date} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canManage={canManage} onSaved={onSaved} onDeleted={onRowDeleted} onPending={delta=>setPendingRows(value=>value+delta)} onRemove={initial?undefined:()=>setDrafts(previous=>previous.filter(value=>value!==key))}/>)}</tbody>
  <tfoot><tr>{canDeliver&&<td className="dispatch-delivery-cell"/>}<th scope="row">Totales</th>{products.map(([key,label])=><TotalCells key={key} total={totals[key]} label={label}/>)}<td className={canCreate?"dispatch-add-cell":""}>{canCreate&&<button type="button" className="dispatch-add-row" aria-label="Agregar fila" title="Agregar fila" disabled={deleting} onClick={()=>setDrafts(previous=>[...previous,requestKey()])}>+</button>}</td></tr></tfoot></table></div>
  {products.some(([key])=>totals[key].pending)&&<p className="panel-muted">* Hay pesos pendientes. Se suman solo los kilos cargados.</p>}
  </div>
 </section>;
}
export default function DispatchTable({dispatches,customers,canEdit=false,canDeliver=false,canManage=false,canCreate=false}){
 const [dates,setDates]=useState(()=>[...new Set(dispatches.map(row=>row.dispatch_date))]);
 const [removedDates,setRemovedDates]=useState([]);
 const [operationWarning,setOperationWarning]=useState('');
 const [expandedDate,setExpandedDate]=useState(()=>dispatches.map(row=>row.dispatch_date).sort().at(-1)??null);
 const [historyOpen,setHistoryOpen]=useState(false);
 const historyId=useId();
 const orderedDates=[...dates].sort((a,b)=>b.localeCompare(a));
 const [batchDate,setBatchDate]=useState("");
 const [creating,setCreating]=useState(false);
 const [notice,setNotice]=useState("");
 function create(event){
  event.preventDefault();
  if(!batchDate)return;
  if(dates.includes(batchDate))setNotice("Ese despacho ya está en el histórico. Podés agregar filas en su tabla.");
  else{setDates(previous=>[...previous,batchDate]);setNotice("");}
  if(batchDate!==[...dates,batchDate].sort().at(-1))setHistoryOpen(true);
  setExpandedDate(batchDate);
  setCreating(false);
 }
 const renderDispatch=date=><DispatchGroup key={date} date={date} expanded={expandedDate===date} onToggle={()=>setExpandedDate(previous=>previous===date?null:date)} dispatches={removedDates.includes(date)?[]:dispatches.filter(row=>row.dispatch_date===date)} customers={customers} canEdit={canEdit} canDeliver={canDeliver} canManage={canManage} canCreate={canCreate} onDeleted={warning=>{setOperationWarning(warning??'');setDates(previous=>previous.filter(value=>value!==date));setRemovedDates(previous=>[...previous,date]);}}/>;
 return <section aria-label="Planilla de despachos">
  <header className="dashboard-dispatch-banner dispatch-page-banner"><Image src="/images/despachos.jpeg" alt="" fill sizes="(max-width: 800px) 100vw, calc(100vw - 238px)" className="dashboard-dispatch-photo"/><h1 className="dashboard-dispatch-title">PEDIDOS / DESPACHOS</h1></header><div className="dispatch-toolbar dispatch-page-heading dispatch-create-toolbar">{canCreate&&<button type="button" onClick={()=>{setCreating(true);setNotice("");}}>Crear lista de pedidos</button>}</div>
  {creating&&<form className="dispatch-toolbar dispatch-create-form" onSubmit={create}><label>Fecha del despacho<DateInput required value={batchDate} onChange={setBatchDate}/></label><button type="button" onClick={()=>setCreating(false)}>Cancelar</button><button type="submit">Crear tabla</button></form>}
  {notice&&<p role="status">{notice}</p>}
  {operationWarning&&<p role="alert" className="dairy-stock-warning">{operationWarning}</p>}
  {orderedDates.length>0&&renderDispatch(orderedDates[0])}
  {orderedDates.length>1&&<><button type="button" className="dispatch-history-toggle" aria-expanded={historyOpen} aria-controls={historyId} onClick={()=>setHistoryOpen(previous=>!previous)}><span aria-hidden="true">{historyOpen?'▾':'▸'}</span> Despachos anteriores</button><div id={historyId} hidden={!historyOpen}>{orderedDates.slice(1).map(renderDispatch)}</div></>}
  {!dates.length&&<p className="commerce-empty">Todavía no hay despachos. Creá el primero para comenzar.</p>}
 </section>;
}
function ProductHeaders({portion,sorted}){return <><th scope="col">{portion?"paq.":"un."}</th><th scope="col" aria-sort={sorted?'descending':undefined}>Kg</th></>;}
function TotalCells({total,label}){return <><td aria-label={`Total ${label}: unidades`}>{total.count}</td><td aria-label={`Total ${label}: kilos${total.pending?", con pesos pendientes":""}`}>{total.kg}{total.pending?" *":""}</td></>;}
