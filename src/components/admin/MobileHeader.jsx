"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useId,useRef,useState} from 'react';
import PanelIcon from './PanelIcon';
import UserAvatar from "./UserAvatar";
import {ROLES} from '@/lib/auth/permissions.mjs';
export default function MobileHeader({userName,roles=[],canManage=false}){
 const [open,setOpen]=useState(false),container=useRef(null),trigger=useRef(null),menuId=useId();
 useEffect(()=>{
  if(!open)return;
  function outside(event){if(!container.current?.contains(event.target))setOpen(false);}
  function escape(event){if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 return <header className="panel-mobile-header">
  <Link href="/admin/dashboard" className="panel-mobile-logo" aria-label="Los Tordos, Panel de Control"><Image src="/logos/logochicoamarillo.svg" alt="" width={28} height={23}/></Link>
  <div ref={container} className="panel-header-user" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
   <span className="panel-header-roles">{roles.map(role=>ROLES[role]).filter(Boolean).join(' · ')}</span>
   <button ref={trigger} type="button" className="panel-header-account" aria-label={`Menú de usuario${userName?`: ${userName}`:''}`} aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}><UserAvatar name={userName}/></button>
   <nav id={menuId} className="panel-user-dropdown" aria-label="Opciones de usuario" hidden={!open} onClick={()=>setOpen(false)}>
    {canManage&&<><Link href="/admin/users"><PanelIcon name="users"/>Usuarios</Link><Link href="/admin/dairy-customers"><PanelIcon name="store"/>Clientes por mayor</Link><Link href="/admin/products"><PanelIcon name="stock"/>Productos por menor</Link></>}
    <Link href="/admin/account" className="panel-user-account-link"><PanelIcon name="account"/>Mi cuenta</Link>
   </nav>
  </div>
 </header>;
}
