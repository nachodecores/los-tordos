"use client";
import {useEffect,useId,useRef,useState} from 'react';
import PanelIcon from '@/components/admin/PanelIcon';

function MapConfirmation({name,address,href,onClose}){
 const dialog=useRef(null),title=useId(),description=useId();
 useEffect(()=>{
  const element=dialog.current,focus=document.activeElement;
  element.showModal();
  return()=>{element.close();if(focus?.isConnected)focus.focus();};
 },[]);
 return <dialog ref={dialog} className="production-modal maps-confirmation" aria-labelledby={title} aria-describedby={description}
  onCancel={event=>{event.preventDefault();onClose();}}
  onClick={event=>{if(event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)onClose();}}>
  <div className="maps-confirmation-symbol"><PanelIcon name="map"/></div>
  <h2 id={title}>¿Abrir dirección en el mapa?</h2>
  <p id={description}><strong>{name}</strong><span>{address}</span></p>
  <div className="maps-confirmation-actions"><button type="button" onClick={onClose}><PanelIcon name="close"/>Cancelar</button><a href={href} target="_blank" rel="noopener noreferrer" onClick={onClose}><PanelIcon name="map"/>Abrir mapa</a></div>
 </dialog>;
}
export default function GoogleMapsLink({address,name}){
 const [open,setOpen]=useState(false);
 const location=address?.trim();
 if(!location)return null;
 const query=/\buruguay\b/i.test(location)?location:`${location}, Uruguay`;
 const href=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
 return <><a href={href} target="_blank" rel="noopener noreferrer" className="customer-maps-link"
  aria-label={`Abrir dirección de ${name} en Google Maps`} title="Abrir en Google Maps" aria-haspopup="dialog"
  onClick={event=>{event.preventDefault();setOpen(true);}}>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
 </a>{open&&<MapConfirmation name={name} address={location} href={href} onClose={()=>setOpen(false)}/>}</>;
}
