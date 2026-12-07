"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import Link from 'next/link';
import PanelIcon from './PanelIcon';
function SettingsReveal({canManage}){
 const [visible,setVisible]=useState(false),[open,setOpen]=useState(false);
 const container=useRef(null),trigger=useRef(null),menuId=useId();
 useEffect(()=>{
  function updateVisibility(){
   const page=document.scrollingElement||document.documentElement;
   const atBottom=Math.ceil(window.scrollY+window.innerHeight)>=page.scrollHeight-2;
   setVisible(atBottom);
   if(!atBottom)setOpen(false);
  }
  function outside(event){if(!container.current?.contains(event.target))setOpen(false);}
  function escape(event){if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}}
  const observer=new ResizeObserver(updateVisibility);
  observer.observe(document.body);
  window.addEventListener('scroll',updateVisibility,{passive:true});
  window.addEventListener('resize',updateVisibility);
  document.addEventListener('click',outside);
  document.addEventListener('keydown',escape);
  updateVisibility();
  return()=>{
   observer.disconnect();
   window.removeEventListener('scroll',updateVisibility);
   window.removeEventListener('resize',updateVisibility);
   document.removeEventListener('click',outside);
   document.removeEventListener('keydown',escape);
  };
 },[]);

 return <div ref={container} className="admin-settings-float" data-visible={visible} data-open={open} inert={!visible} aria-hidden={!visible}>
  <nav id={menuId} className="admin-settings-satellites" aria-label="Accesos de configuración" inert={!open} aria-hidden={!open}>
   {canManage&&<><Link href="/admin/users" className="admin-settings-satellite" aria-label="Usuarios"><span>Usuarios</span><i><PanelIcon name="users"/></i></Link>
   <Link href="/admin/dairy-customers" className="admin-settings-satellite" aria-label="Clientes por mayor"><span>Clientes por mayor</span><i><PanelIcon name="store"/></i></Link>
   <Link href="/admin/products" className="admin-settings-satellite" aria-label="Productos por menor"><span>Productos por menor</span><i><PanelIcon name="stock"/></i></Link></>}
  </nav>
  <button ref={trigger} type="button" className="admin-floating-settings" aria-label="Configuración" title="Configuración" aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}><PanelIcon name="settings"/></button>
 </div>;
}
export default function FloatingSettings({canManage=false}){const pathname=usePathname();return <SettingsReveal key={pathname} canManage={canManage}/>;}
