"use client";
import Link from 'next/link';
import {useEffect,useId,useRef,useState} from 'react';
import {logout} from '@/app/auth/actions';
import {ROLES} from '@/lib/auth/permissions.mjs';
import PanelIcon from './PanelIcon';

export default function AccountSheet({name,email,roles=[]}){
 const dialog=useRef(null),trigger=useRef(null),timer=useRef(null),labelId=useId();
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false);
 const roleLabel=roles.map(role=>ROLES[role]??role).join(' · ');
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{
  if(!open)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previous;};
 },[open]);
 function show(){if(open)return;setClosing(false);setOpen(true);dialog.current.showModal();}
 function close(){
  if(closing)return;setClosing(true);
  timer.current=setTimeout(()=>{dialog.current.close();setOpen(false);setClosing(false);trigger.current?.focus();},window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:220);
 }
 return <>
  <button ref={trigger} type="button" className="panel-footer-roles" aria-label={`${roleLabel||'Mi cuenta'}: abrir Mi cuenta`} aria-haspopup="dialog" aria-expanded={open} onClick={show}>{roleLabel||'Mi cuenta'}</button>
  <dialog ref={dialog} className={`account-sheet${closing?' is-closing':''}`} aria-labelledby={labelId} onCancel={event=>{event.preventDefault();close();}} onClick={event=>{
   if(event.target!==event.currentTarget)return;
   const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
  }}>
   <div className="account-sheet-heading"><h2 id={labelId} className="commerce-visually-hidden">Mi cuenta</h2><button type="button" className="account-sheet-close" aria-label="Cerrar Mi cuenta" onClick={close}><PanelIcon name="close"/></button></div>
   <dl className="panel-account-data"><div><dt>Nombre</dt><dd>{name}</dd></div><div><dt>Correo de acceso</dt><dd>{email}</dd></div><div><dt>Roles asignados</dt><dd>{roleLabel}</dd></div></dl>
   <div className="panel-account-actions"><Link href="/auth/password" className="panel-primary-link" aria-label="Cambiar contraseña" title="Cambiar contraseña"><PanelIcon name="key"/></Link><form action={logout}><button type="submit" className="panel-logout" aria-label="Cerrar sesión" title="Cerrar sesión"><PanelIcon name="logout"/></button></form></div>
  </dialog>
 </>;
}
