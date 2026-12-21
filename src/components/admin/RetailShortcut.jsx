'use client';
import Link from 'next/link';
import {useEffect,useId,useRef,useState} from 'react';
import PanelIcon from './PanelIcon';
import LinkLoading from './LinkLoading';

export default function RetailShortcut({items}) {
 const tile=useRef(null),dialog=useRef(null),trigger=useRef(null),titleId=useId();
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  if(!open)return;
  const element=dialog.current,previousFocus=trigger.current,previousOverflow=document.body.style.overflow;
  function fit(){
   const rect=tile.current.getBoundingClientRect();
   const header=document.querySelector('.panel-mobile-header')?.getBoundingClientRect().bottom??0;
   const footer=document.querySelector('.panel-footer')?.getBoundingClientRect().top??window.innerHeight;
   const height=Math.min(rect.height,footer-header);
   element.style.height=`${height}px`;
   element.style.top=`${Math.max(header,Math.min(rect.top,footer-height))}px`;
  }
  fit();element.showModal();document.body.style.overflow='hidden';
  window.addEventListener('resize',fit);
  return()=>{window.removeEventListener('resize',fit);element.close();document.body.style.overflow=previousOverflow;if(previousFocus?.isConnected)previousFocus.focus();};
 },[open]);
 function outside(event){
  if(event.target!==event.currentTarget)return;
  const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)setOpen(false);
 }
 return <div ref={tile} className="dashboard-dispatch-banner dashboard-retail-shortcut">
  <button ref={trigger} type="button" className="retail-access-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span className="dashboard-dispatch-title"><span>VENTAS AL</span><span>POR MENOR</span></span></button>
  {open&&<dialog ref={dialog} className="retail-access-dialog" aria-labelledby={titleId} onClick={outside} onCancel={event=>{event.preventDefault();setOpen(false);}}>
   <h2 id={titleId} className="commerce-visually-hidden">Ventas al por menor</h2>
   <div className="retail-access-options" style={{'--retail-access-columns':items.length}}>{items.map(item=><Link key={item.href} href={item.href} onClick={()=>setOpen(false)}><span>{item.label}</span><LinkLoading/></Link>)}</div>
   <button type="button" className="retail-access-close" aria-label="Cerrar accesos de ventas al por menor" onClick={()=>setOpen(false)}><PanelIcon name="close"/></button>
  </dialog>}
 </div>;
}
