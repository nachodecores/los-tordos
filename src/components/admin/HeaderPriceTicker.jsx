"use client";
import {useEffect,useState} from 'react';
export default function HeaderPriceTicker({items,month,partial}){
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false),[leaving,setLeaving]=useState(false);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const changed=()=>setReduced(media.matches);changed();media.addEventListener('change',changed);return()=>media.removeEventListener('change',changed);},[]);
 useEffect(()=>{if(paused||reduced||items.length<2)return;const timer=setInterval(()=>setLeaving(true),6000);return()=>clearInterval(timer);},[paused,reduced,items.length]);
 useEffect(()=>{
  if(!leaving)return;
  const timer=setTimeout(()=>{setIndex(value=>(value+1)%items.length);setLeaving(false);},reduced?0:300);
  return()=>clearTimeout(timer);
 },[leaving,reduced,items.length]);
 const current=items[index%items.length];
 return <div className="header-metrics-with-month"><span className="header-metrics-month">{month}</span><button type="button" className="header-price-ticker" onClick={()=>{if(items.length>1)setLeaving(true);}} onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)} aria-label={`${current.label}: ${current.value}. ${month}${partial?'. Datos incompletos':''}. Ver siguiente indicador`}>
  <span className={`header-price-slide${leaving?" is-leaving":""}`} key={index}><strong>{current.value}</strong><span className="header-price-period">{current.label}{partial?" *":""}</span></span>
 </button></div>;
}