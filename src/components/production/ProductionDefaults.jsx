"use client";
import {useState} from 'react';
import {saveProductionDefaults} from '@/app/admin/production/actions';
import PanelIcon from '@/components/admin/PanelIcon';
export default function ProductionDefaults({initial,canEdit=false}){
 const [local,setLocal]=useState(null),[editing,setEditing]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
 const data=local?.original===initial?local.data:initial;
 const [values,setValues]=useState({provolone:'',parmesan:''});
 function edit(){setValues({provolone:String(data.provolone_count),parmesan:String(data.parmesan_count)});setError('');setEditing(true);}
 async function save(event){event.preventDefault();if(pending)return;setPending(true);setError('');try{
  const result=await saveProductionDefaults({...values,date:data.effective_date,version:data.version});
  if(result.error)setError(result.error);else{setLocal({original:initial,data:result.data});setEditing(false);}
 }catch{setError('No pudimos confirmar el guardado. Recargá para comprobarlo.');}finally{setPending(false);}}
 if(!data)return <p className="panel-muted">Falta habilitar los valores por defecto de elaboración en la base de datos.</p>;
 return <form className="production-defaults" aria-label="Elaboración por defecto" onSubmit={save}>
  <table><caption>Elaboración por defecto</caption><thead><tr><th scope="col">Provo</th><th scope="col">Parme</th>{canEdit&&<th scope="col"><span className="commerce-visually-hidden">Editar</span></th>}</tr></thead><tbody><tr>
   {['provolone','parmesan'].map(key=><td key={key}>{editing?<input aria-label={`Hormas de ${key==='provolone'?'Provo':'Parme'} por defecto`} inputMode="numeric" pattern="[0-9]+" required maxLength={10} value={values[key]} disabled={pending} onChange={event=>setValues(previous=>({...previous,[key]:event.target.value}))}/>:data[`${key}_count`]}</td>)}
   {canEdit&&<td className="production-defaults-actions">{editing?<><button type="button" aria-label="Cancelar edición" disabled={pending} onClick={()=>{setEditing(false);setError('');}}><PanelIcon name="close"/></button><button type="submit" aria-label="Guardar valores por defecto" disabled={pending}><PanelIcon name="save"/></button></>:<button type="button" aria-label="Editar valores por defecto" onClick={edit}><PanelIcon name="edit"/></button>}</td>}
  </tr></tbody></table>{error&&<p role="alert" className="access-error">{error}</p>}
 </form>;
}
