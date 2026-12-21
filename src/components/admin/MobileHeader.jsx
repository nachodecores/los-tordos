"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useId,useRef,useState} from 'react';
import PanelIcon from './PanelIcon';
import PanelViewSwitch from './PanelViewSwitch';
export default function MobileHeader({userName,sections=[],canManage=false,views=[],activeView}){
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
   <button ref={trigger} type="button" className="panel-header-account" aria-label={`Menú de usuario${userName?`: ${userName}`:''}`} aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
   <nav id={menuId} className="panel-user-dropdown" aria-label="Opciones de usuario" hidden={!open} onClick={()=>setOpen(false)}>
    {views.length>1&&<PanelViewSwitch activeView={activeView} views={views}/>}
    {sections.length>0&&<div className="panel-user-sections">{sections.map(item=><Link key={item.href} href={item.href}><PanelIcon name={item.icon}/>{item.label}</Link>)}</div>}
    {canManage&&<><Link href="/admin/users"><PanelIcon name="users"/>Usuarios</Link><Link href="/admin/dairy-customers"><PanelIcon name="store"/>Clientes por mayor</Link><Link href="/admin/products"><PanelIcon name="stock"/>Productos por menor</Link></>}
   </nav>
  </div>
 </header>;
}
