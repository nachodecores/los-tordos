"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {saveMonthlyCost} from '@/app/admin/dashboard/cost-actions';
import {costBasis,normalizedCostAmount} from '@/lib/admin/costs.mjs';
import DecimalInput from '@/components/commercial/DecimalInput';
import PanelIcon from './PanelIcon';
import LoadingSpinner from './LoadingSpinner';
export default function CostEditor({row,month,onClose,onSaved}){
 const dialog=useRef(null),titleId=useId();
 const [amount,setAmount]=useState(row.amount??''),[pending,setPending]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';element.querySelector('input:not([type=hidden])')?.focus();
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(!pending&&(amount===(row.amount??'')||window.confirm('¿Salir sin guardar este costo?')))onClose();}
 async function submit(event,reset=false){
  event?.preventDefault();if(pending)return;
  const value=normalizedCostAmount(amount);
  if(!reset&&value===null){setError('Ingresá el importe; puede ser cero.');return;}
  const override=!reset&&(row.manual||value!==normalizedCostAmount(row.amount));
  setPending(true);setError('');
  try{
   const result=await saveMonthlyCost({month,key:row.key,version:row.version,fingerprint:row.fingerprint,override,amount:value,validate:!reset&&!(Number(row.consumption_pending)>0)});
   if(result.error)setError(result.error);else onSaved(result.data);
  }catch{setError('No pudimos confirmar el guardado. Recargá la página para comprobar su estado.');}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal costs-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={titleId}>{row.label}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
  <p className="cost-basis">{costBasis(row)}</p>
  <form className="access-form production-modal-form" onSubmit={submit}>
   <label>Monto ($)<DecimalInput name="amount" value={amount} decimals={0} required maxLength={17} disabled={pending} onChange={event=>{setAmount(event.target.value);setError('');}}/></label>
   {row.manual&&row.suggested_amount!==null&&<button type="button" className="cost-reset" disabled={pending} onClick={()=>submit(null,true)}><PanelIcon name="refresh"/>Volver al importe sugerido</button>}
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions"><button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={pending}>{pending?<LoadingSpinner label="Guardando costo"/>:<PanelIcon name="save"/>}{Number(row.consumption_pending)>0?'Guardar':'Guardar y validar'}</button></div>
  </form>
 </dialog>;
}
