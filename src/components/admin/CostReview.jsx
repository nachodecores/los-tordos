"use client";
import CostStructure from './CostStructure';
import {useEffect,useState} from 'react';
import {saveMonthlyCost} from '@/app/admin/dashboard/cost-actions';
import {formatDecimal,formatDate} from '@/lib/commercial/format.mjs';
import PanelIcon from './PanelIcon';
import LoadingSpinner from './LoadingSpinner';
import CostEditor from './CostEditor';
export default function CostReview({initial}){
 const [local,setLocal]=useState(null),[editing,setEditing]=useState(null),[pending,setPending]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const data=local?.original===initial?local.data:initial;
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2500);return()=>clearTimeout(timer);},[notice]);
 function saved(next){setLocal({original:initial,data:next});setEditing(null);setNotice('Costo actualizado');setError('');}
 async function validate(row){
  if(pending)return;setPending(row.key);setError('');
  try{const result=await saveMonthlyCost({month:data.month,key:row.key,version:row.version,fingerprint:row.fingerprint,override:row.manual,amount:row.amount,validate:!row.validated});if(result.error)setError(result.error);else{setLocal({original:initial,data:result.data});setNotice(row.validated?'Validación retirada':'Costo validado');}}
  catch{setError('No pudimos confirmar el cambio. Recargá para comprobar su estado.');}finally{setPending(null);}
 }

 return <section className="cost-review" aria-label="Revisión de costos del mes">
    <CostStructure rows={data.rows}/><div className="commerce-table-wrap costs-table-wrap"><table className="commerce-table costs-table"><caption className="commerce-visually-hidden">Costos mensuales editables en pesos uruguayos</caption><colgroup><col/><col className="cost-amount-column"/><col className="cost-action-column"/><col className="cost-action-column"/></colgroup><thead><tr><th scope="col">Concepto</th><th scope="col">Monto ($)</th><th scope="col"><span className="commerce-visually-hidden">Validado</span><PanelIcon name="check"/></th><th scope="col"><span className="commerce-visually-hidden">Editar</span></th></tr></thead><tbody>
     {data.rows.map(row=><tr key={row.key} className={row.validated?'cost-validated':''}><th scope="row">{row.label}<small>{row.manual?'Ajuste manual':row.kind==='purchase'?(row.amount===null?'A completar':'Sugerido'):['milk','batches','dispatches'].includes(row.kind)?'Calculado':'Sugerido'}</small>{row.key==='other'&&row.automatic_consumption!==undefined&&<small>Incluye $ {formatDecimal(row.automatic_consumption,0)} de consumos{Number(row.consumption_pending)>0?' (parcial)':''}</small>}</th><td>{row.amount===null?'—':formatDecimal(row.amount,0)}</td><td><button type="button" className={`cost-validation-button${row.validated?' is-validated':''}`} disabled={pending!==null||row.amount===null||Number(row.consumption_pending)>0} aria-pressed={row.validated} aria-label={`${row.validated?'Retirar validación de':'Validar'} ${row.label}`} title={row.validated?`Validado por ${row.validated_by_name} · ${formatDate(row.validated_at)}`:row.validated_at?'Los datos de origen cambiaron. Revisar y volver a validar.':'Validar importe'} onClick={()=>validate(row)}>{pending===row.key?<LoadingSpinner label="Actualizando validación"/>:<PanelIcon name="check"/>}</button></td><td><button type="button" className="cost-edit-button" disabled={pending!==null} aria-label={`Editar ${row.label}`} onClick={()=>{setError('');setEditing(row);}}><PanelIcon name="edit"/></button></td></tr>)}
    </tbody><tfoot><tr><th scope="row">TOTAL</th><td>{formatDecimal(data.total,0)}</td><td colSpan={2}/></tr></tfoot></table></div>
   {error&&<p role="alert" className="access-error">{error}</p>}{notice&&<p role="status" className="production-notice">{notice}</p>}
   {editing&&<CostEditor key={editing.key} row={editing} month={data.month} onClose={()=>setEditing(null)} onSaved={saved}/>}
 </section>;
}
