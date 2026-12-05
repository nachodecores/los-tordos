"use client";
import {formatKg} from "@/lib/commercial/format.mjs";
import {useEffect,useId,useRef,useState} from 'react';
import DecimalInput from "@/components/commercial/DecimalInput";
import PanelIcon from '@/components/admin/PanelIcon';
import DateInput from '@/components/commercial/DateInput';
import {formatDateOnly} from '@/lib/commercial/format.mjs';
import {savePortioningRow,deletePortioningRow} from '@/app/admin/portioning/actions';

const cheeses={provolone:'Provolone',parmesan:'Parmesano'};
const number=value=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:3}).format(value);
function requestKey(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
function fields(record){
 const values=Object.fromEntries(['portioning_date','cheese_type','whole_count','input_kg'].map(key=>[key,String(record?.[key]??'')]));
 for(const presentation of ['fetas','pedazo']){
  const line=record?.outputs?.find(output=>output.presentation===presentation);
  values[`${presentation}_count`]=String(line?.package_count??'');
  values[`${presentation}_kg`]=String(line?.output_kg??'');
 }
 return values;
}
function PortioningModal({record,onClose,onSaved,onDeleted}){
 const dialog=useRef(null),titleId=useId();
 const [values,setValues]=useState(()=>fields(record));
 const [key]=useState(requestKey);
 const [pending,setPending]=useState(false),[blocked,setBlocked]=useState(false),[error,setError]=useState('');
 const dirty=JSON.stringify(values)!==JSON.stringify(fields(record));
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';element.querySelector('input:not([type=hidden])')?.focus();
  return ()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(pending)return;if(dirty&&!window.confirm('¿Salir sin guardar los cambios?'))return;onClose();}
 function outside(event){
  if(event.target!==event.currentTarget)return;
  const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }
 function change(name,value){setValues(previous=>({...previous,[name]:value}));setError('');}
 async function submit(event){
  event.preventDefault();if(pending||blocked)return;const form=new FormData(event.currentTarget);
  setPending(true);setError('');
  try{const result=await savePortioningRow(form);if(result.error){setError(result.error);setBlocked(Boolean(result.reloadRequired));}else onSaved(result.record);}
  catch{setError('No pudimos confirmar el guardado. Recargá para comprobarlo antes de continuar.');setBlocked(true);}
  finally{setPending(false);}
 }
 async function remove(){
  if(!record||pending||blocked||!window.confirm(`¿Eliminar el fraccionamiento del ${formatDateOnly(record.portioning_date)}?`))return;
  setPending(true);setError('');
  try{const result=await deletePortioningRow(record.id,record.version);if(result.error)setError(result.error);else onDeleted(record.id);}
  catch{setError('No pudimos confirmar la eliminación. Recargá para comprobar su estado.');setBlocked(true);}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal portioning-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={outside}>
  <div className="production-modal-heading"><h2 id={titleId}>{record?'Editar fraccionamiento':'Registrar fraccionamiento'}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
  <form className="access-form production-modal-form" onSubmit={submit} aria-busy={pending}>
   <input type="hidden" name="id" value={record?.id??''}/><input type="hidden" name="version" value={record?.version??''}/><input type="hidden" name="request_key" value={key}/>
   <fieldset disabled={pending||blocked}>
    <label>Fecha<DateInput name="portioning_date" required value={values.portioning_date} onChange={value=>change('portioning_date',value)}/></label>
    <label>Queso<select name="cheese_type" required value={values.cheese_type} onChange={event=>change('cheese_type',event.target.value)}><option value="">Elegí el queso</option>{Object.entries(cheeses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    {[['Utilizado','whole_count','Hormas','input_kg']].map(([legend,count,label,kg])=><fieldset key={count} className="production-modal-counts"><legend>{legend}</legend><div className="commerce-form-row">
     <label>{label}<input name={count} inputMode="numeric" pattern="[0-9]+" maxLength={10} required value={values[count]} onChange={event=>change(count,event.target.value)}/></label>
     <label>Kg<DecimalInput name={kg} inputMode="decimal" required value={values[kg]} onChange={event=>change(kg,event.target.value)}/></label>
    </div></fieldset>)}
    {record&&!record.outputs&&<p className="panel-muted">Registro anterior sin desglose: {number(record.package_count)} paquetes y {formatKg(record.output_kg)} kg. Completá las presentaciones para guardar la corrección.</p>}
    <p className="panel-muted">Completá fetas, pedazo o ambos. Dejá vacía la presentación que no se preparó.</p>
    {['fetas','pedazo'].map(presentation=><fieldset key={presentation} className="production-modal-counts"><legend>{presentation==='fetas'?'Fetas':'Pedazo'}</legend>
     <div className="commerce-form-row"><label>Paquetes<input name={`${presentation}_count`} inputMode="numeric" pattern="[0-9]+" maxLength={10} value={values[`${presentation}_count`]} onChange={event=>change(`${presentation}_count`,event.target.value)}/></label><label>Kg<DecimalInput name={`${presentation}_kg`} inputMode="decimal" value={values[`${presentation}_kg`]} onChange={event=>change(`${presentation}_kg`,event.target.value)}/></label></div>
    </fieldset>)}
   </fieldset>
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions">{record&&<button type="button" className="production-modal-delete" disabled={pending||blocked} onClick={remove}><PanelIcon name="delete"/>Eliminar</button>}<button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={pending||blocked}><PanelIcon name="save"/>{pending?'Procesando…':'Guardar'}</button></div>
  </form>
 </dialog>;
}
export default function PortioningTable({batches}){
 const [rows,setRows]=useState(batches),[modal,setModal]=useState(null),[notice,setNotice]=useState('');
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2500);return()=>clearTimeout(timer);},[notice]);
 const ordered=[...rows].sort((a,b)=>b.portioning_date.localeCompare(a.portioning_date)||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id));
 function saved(record){setRows(previous=>[...previous.filter(row=>row.id!==record.id),record]);setModal(null);setNotice('Guardado');}
 function deleted(id){setRows(previous=>previous.filter(row=>row.id!==id));setModal(null);setNotice('Registro eliminado');}
 return <section aria-label="Planilla de fraccionamiento">
  <div className="dispatch-toolbar"><button type="button" onClick={()=>{setNotice('');setModal({record:null});}}>Registrar fraccionamiento</button></div>
  {notice&&<p role="status" className="production-notice">{notice}</p>}
  <div className="commerce-table-wrap portioning-sheet" role="region" aria-label="Tabla de fraccionamiento" tabIndex={0}>
   <table className="commerce-table"><caption className="commerce-visually-hidden">Fraccionamiento en quesería</caption><thead>
    <tr><th rowSpan={2} scope="col">Fecha</th><th rowSpan={2} scope="col">Queso</th><th colSpan={2} scope="colgroup">Utilizado</th><th colSpan={2} scope="colgroup">Fetas</th><th colSpan={2} scope="colgroup">Pedazo</th><th rowSpan={2} scope="col">Merma kg</th><th rowSpan={2} scope="col"><span className="commerce-visually-hidden">Acciones</span></th></tr>
    <tr><th scope="col">un.</th><th scope="col">kg</th><th scope="col">paq.</th><th scope="col">kg</th><th scope="col">paq.</th><th scope="col">kg</th></tr>
   </thead><tbody>{ordered.map(row=><tr key={row.id}><td>{formatDateOnly(row.portioning_date)}</td><td>{cheeses[row.cheese_type]}{!row.outputs&&<small>Sin desglose</small>}</td><td>{number(row.whole_count)}</td><td>{formatKg(row.input_kg)}</td>{['fetas','pedazo'].map(presentation=><OutputCells key={presentation} row={row} presentation={presentation}/>)}<td>{formatKg(row.loss_kg)}</td><td className="portioning-edit-cell"><button type="button" className="production-edit-button" aria-label={`Editar fraccionamiento del ${formatDateOnly(row.portioning_date)}`} title="Editar" onClick={()=>{setNotice('');setModal({record:row});}}><PanelIcon name="edit"/></button></td></tr>)}</tbody></table>
  </div>
  {!rows.length&&<p className="commerce-empty">Todavía no hay fraccionamientos registrados.</p>}
  {modal&&<PortioningModal key={modal.record?.id??'new'} record={modal.record} onClose={()=>setModal(null)} onSaved={saved} onDeleted={deleted}/>}
 </section>;
}
function OutputCells({row,presentation}){
 const output=row.outputs?.find(line=>line.presentation===presentation);
 return <><td title={output?.product_name}>{output?number(output.package_count):row.outputs?'':'—'}</td><td title={output?.product_name}>{output?formatKg(output.output_kg):row.outputs?'':'—'}</td></>;
}
