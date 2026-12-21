"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {loadDairyStock} from '@/app/admin/dairy-stock/actions';
import {nextProductionDate} from '@/lib/production/defaults.mjs';
import DairyStock from './DairyStock';

export default function StockDrawer({canManage}){
 const dialog=useRef(null),trigger=useRef(null),timer=useRef(null),request=useRef(0),titleId=useId();
 const prepared=useRef(null);
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>()=>{clearTimeout(timer.current);request.current++;},[]);
 useEffect(()=>{
  if(!open)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previous;};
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
  setData(null);setError('');setClosing(false);setOpen(true);dialog.current.showModal();
  const current=++request.current;
  try{const result=await preparedRequest;if(current!==request.current)return;if(result.error)setError(result.error);else setData(result.data);}
  catch{if(current===request.current)setError('No pudimos cargar el stock. Cerrá el panel y volvé a intentar.');}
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
   <div className="stock-drawer-heading"><h2 id={titleId} className="commerce-visually-hidden">Stock de quesería</h2><button type="button" className="stock-drawer-close" aria-label="Cerrar stock" onClick={close}>×</button></div>
   {open&&(error?<p role="alert" className="access-error">{error}</p>:data?<DairyStock initial={data} today={nextProductionDate(null)} canManage={canManage}/>:<p role="status" className="stock-drawer-loading">Cargando stock…</p>)}
  </dialog>
 </>;
}
