"use client";
import {useEffect,useId,useRef,useState} from 'react';
import InviteUserSection from "./InviteUserSection";
import PanelIcon from './PanelIcon';
import {ROLES} from '@/lib/auth/permissions.mjs';
import {updateAccess,deleteUser,resendInvitation} from '@/app/admin/users/actions';

function fields(profile){return {name:profile.name,roles:[...profile.roles].sort(),active:profile.active};}
function UserModal({profile,onClose,onSaved,onDeleted,currentUserId}){
 const dialog=useRef(null),titleId=useId();
 const [deliveryMessage,setDeliveryMessage]=useState('');
 const [values,setValues]=useState(()=>fields(profile)),[pending,setPending]=useState(false),[error,setError]=useState(''),[blocked,setBlocked]=useState(false);
 const dirty=JSON.stringify({...values,roles:[...values.roles].sort()})!==JSON.stringify(fields(profile));
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement,overflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';element.querySelector('input[name=name]')?.focus();
  return()=>{element.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus();};
 },[]);
 function close(){if(!pending&&(!dirty||window.confirm('¿Salir sin guardar los cambios del usuario?')))onClose();}
 function change(key,value){setValues(previous=>({...previous,[key]:value}));setError('');}
 async function submit(event){
  event.preventDefault();if(pending||blocked)return;
  const form=new FormData(event.currentTarget);setPending(true);setError('');
  try{
   const result=await updateAccess({},form);
   if(result.error)setError(result.error);
   else onSaved({...profile,...values,name:values.name.trim()});
  }catch{setBlocked(true);setError('No pudimos confirmar el guardado. Recargá la página para comprobar el estado antes de intentar nuevamente.');}
  finally{setPending(false);}
 }
 async function resend(){
  if(pending||blocked)return;
  const form=new FormData();form.set('profile_id',profile.id);setPending(true);setError('');setDeliveryMessage('');
  try{const result=await resendInvitation({},form);if(result.error)setError(result.error);else setDeliveryMessage('Enlace nuevo enviado. Usá el último correo recibido.');}
  catch{setError('No pudimos confirmar el envío. Intentá nuevamente más tarde.');}
  finally{setPending(false);}
 }
 async function remove(){
  if(pending||blocked||profile.id===currentUserId)return;
  if(!window.confirm(`¿Eliminar a ${profile.name}? Se bloqueará su acceso y se conservarán sus registros anteriores.`))return;
  setPending(true);setError('');
  try{const result=await deleteUser(profile.id);if(result.error)setError(result.error);else onDeleted(profile.id);}
  catch{setBlocked(true);setError('No pudimos confirmar la eliminación. Recargá la página para comprobar su estado.');}
  finally{setPending(false);}
 }
 return <dialog ref={dialog} className="production-modal users-modal" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 }}>
  <div className="production-modal-heading"><h2 id={titleId}>Editar usuario</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" disabled={pending} onClick={close}>×</button></div>
  <form className="access-form production-modal-form" onSubmit={submit} aria-busy={pending}>
   <input type="hidden" name="id" value={profile.id}/>
   <fieldset disabled={pending||blocked}>
    <label>Nombre<input name="name" autoComplete="name" required maxLength={100} value={values.name} onChange={event=>change('name',event.target.value)}/></label>
    <label>Correo<input type="email" value={profile.email} readOnly aria-readonly="true"/></label>
    <fieldset className="users-modal-roles"><legend>Roles</legend>{Object.entries(ROLES).map(([role,label])=><label key={role}><input type="checkbox" name="roles" value={role} checked={values.roles.includes(role)} onChange={event=>change('roles',event.target.checked?[...values.roles,role]:values.roles.filter(value=>value!==role))}/>{label}</label>)}</fieldset>
    <label className="users-modal-active"><input type="checkbox" name="active" checked={values.active} onChange={event=>change('active',event.target.checked)}/>Acceso habilitado</label>
    {profile.onboarding_required&&<div><p className="panel-muted">Pendiente de activación de la cuenta.</p><button type="button" onClick={resend}>Reenviar enlace</button></div>}
   </fieldset>
   {deliveryMessage&&<p role="status">{deliveryMessage}</p>}
   {error&&<p role="alert" className="access-error">{error}</p>}
   <div className="production-modal-actions modal-edit-actions"><button type="button" className="production-modal-delete" disabled={pending||blocked||profile.id===currentUserId} title={profile.id===currentUserId?"No podés eliminar tu propia cuenta":undefined} onClick={remove}><PanelIcon name="delete"/>Eliminar</button><button type="button" className="production-modal-cancel" disabled={pending} onClick={close}><PanelIcon name="close"/>Cancelar</button><button type="submit" disabled={pending||blocked}><PanelIcon name="save"/>{pending?'Guardando…':'Guardar'}</button></div>
  </form>
 </dialog>;
}
export default function UsersTable({profiles,invitationForm,currentUserId}){
 const [inviteOpen,setInviteOpen]=useState(false),inviteId=useId();
 const [removed,setRemoved]=useState([]);
 const [updates,setUpdates]=useState({}),[editing,setEditing]=useState(null),[notice,setNotice]=useState('');
 // Una revalidación del servidor prevalece sobre la copia local recién guardada.
 const rows=profiles.filter(profile=>!removed.includes(profile.id)).map(profile=>updates[profile.id]?.original===profile?updates[profile.id].record:profile);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2500);return()=>clearTimeout(timer);},[notice]);
 function saved(profile){setUpdates(previous=>({...previous,[profile.id]:{original:profiles.find(row=>row.id===profile.id),record:profile}}));setEditing(null);setNotice('Guardado');}
 function deleted(id){setRemoved(previous=>[...previous,id]);setEditing(null);setNotice("Usuario eliminado");}
 return <section aria-label="Usuarios">
  {notice&&<p role="status" className="production-notice">{notice}</p>}
  <div className="commerce-table-wrap dispatch-sheet users-sheet" role="region" aria-label="Tabla de usuarios" tabIndex={0}>
   <table className="commerce-table"><caption className="commerce-visually-hidden">Usuarios y roles</caption><colgroup><col/><col/><col/><col className="users-action-column"/></colgroup>
    <thead><tr><th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Roles</th><th scope="col" className="users-invite-cell"><button type="button" className="dispatch-add-row" aria-label="Invitar usuario" title="Invitar usuario" aria-expanded={inviteOpen} aria-controls={inviteId} onClick={()=>setInviteOpen(previous=>!previous)}>+</button></th></tr></thead>
    <tbody>{rows.map(profile=><tr key={profile.id}><th scope="row">{profile.name}</th><td>{profile.email}</td><td>{profile.roles.map(role=>ROLES[role]??role).join(', ')}</td><td className="users-edit-cell"><button type="button" className="production-edit-button" aria-label={`Editar usuario ${profile.name}`} title="Editar" onClick={()=>{setNotice('');setEditing(profile);}}><PanelIcon name="edit"/></button></td></tr>)}</tbody>
   </table>
  </div>
  <InviteUserSection open={inviteOpen} id={inviteId}>{invitationForm}</InviteUserSection>
  {editing&&<UserModal key={editing.id} profile={editing} currentUserId={currentUserId} onDeleted={deleted} onClose={()=>setEditing(null)} onSaved={saved}/>}
 </section>;
}
