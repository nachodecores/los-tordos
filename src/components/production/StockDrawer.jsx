"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {loadDairyStock} from '@/app/admin/dairy-stock/actions';
import {nextProductionDate} from '@/lib/production/defaults.mjs';
import DairyStock from './DairyStock';

function positionStockPanel(element,button){
 const rect=button.getBoundingClientRect();
 const headerBottom=document.querySelector('.panel-mobile-header')?.getBoundingClientRect().bottom??0;
 element.style.left=`${rect.left}px`;
 element.style.width=`${rect.width}px`;
 element.style.bottom=`${Math.max(0,window.innerHeight-rect.bottom)}px`;
 element.style.maxHeight=`${Math.max(120,rect.bottom-headerBottom-8)}px`;
}

export default function StockDrawer({canManage}){
 const dialog=useRef(null),trigger=useRef(null),timer=useRef(null),request=useRef(0),titleId=useId();
 const prepared=useRef(null);
 const [updating,setUpdating]=useState(false),[revision,setRevision]=useState(0);
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>()=>{clearTimeout(timer.current);request.current++;},[]);
 useEffect(()=>{
  if(!open)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';
  const fit=()=>positionStockPanel(dialog.current,trigger.current);
  fit();window.addEventListener('resize',fit);window.addEventListener('scroll',fit,{passive:true});
  return()=>{document.body.style.overflow=previous;window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);};
 },[open]);
 function prepare(){
  if(open)return;
  if(!prepared.current||Date.now()-prepared.current.started>10000){
   prepared.current={started:Date.now(),promise:loadDairyStock(null,false).catch(()=>({error:'No pudimos cargar el stock. Cerrá el panel y volvé a intentar.'}))};
  }
 }
 async function show(){
  if(open)return;
  prepare();const preparedRequest=prepared.current.promise;prepared.current=null;
  setUpdating(true);setError('');setClosing(false);setOpen(true);positionStockPanel(dialog.current,trigger.current);dialog.current.showModal();
  const current=++request.current;
  try{const result=await preparedRequest;if(current!==request.current)return;if(result.error)setError(result.error);else{setData(result.data);setRevision(value=>value+1);}}
  catch{if(current===request.current)setError('No pudimos cargar el stock. Cerrá el panel y volvé a intentar.');}
  finally{if(current===request.current)setUpdating(false);}
 }
 function close(){
  if(closing)return;
  setClosing(true);request.current++;
  timer.current=setTimeout(()=>{dialog.current.close();setOpen(false);setClosing(false);trigger.current?.focus();},window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:220);
 }
 return <>
  <button ref={trigger} type="button" className="stock-drawer-trigger" aria-haspopup="dialog" aria-expanded={open} onPointerEnter={prepare} onFocus={prepare} onPointerDown={prepare} onClick={show}>Stock disponible</button>
  <dialog ref={dialog} className={`stock-drawer${closing?' is-closing':''}`} aria-labelledby={titleId} onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();close();}} onClick={event=>{
   if(event.target!==event.currentTarget)return;
   const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
  }}>
   <div className="stock-drawer-content">
   <div className="stock-drawer-heading"><h2 id={titleId} className="commerce-visually-hidden">Stock de quesería</h2>{open&&updating&&<p role="status" className="stock-drawer-update">{data?'Actualizando…':'Cargando stock…'}</p>}<button type="button" className="stock-drawer-close" aria-label="Cerrar stock" onClick={close}>×</button></div>
   {open&&<>
    {error&&<p role="alert" className="access-error">{data?'No pudimos actualizar el stock. Se muestra el último saldo consultado.':error}</p>}
    {data&&<div inert={updating||!!error}><DairyStock key={revision} initial={data} today={nextProductionDate(null)} canManage={canManage} onDataChange={setData}/></div>}
   </>}
   </div>
   <button type="button" className="stock-drawer-base" onClick={close} aria-label="Cerrar stock disponible">Stock disponible</button>
  </dialog>
 </>;
}
