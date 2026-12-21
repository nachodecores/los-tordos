'use client';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';

function useDispatchScrollProgress() {
 const [progress,setProgress]=useState(0);
 useEffect(()=>{
  let frame;
  const update=()=>setProgress(Math.min(1,Math.max(0,window.scrollY)/160));
  const onScroll=()=>{
   if(frame!==undefined)return;
   frame=requestAnimationFrame(()=>{frame=undefined;update();});
  };
  update();
  window.addEventListener('scroll',onScroll,{passive:true});
  return()=>{window.removeEventListener('scroll',onScroll);if(frame!==undefined)cancelAnimationFrame(frame);};
 },[]);
 return progress;
}

export function DispatchControls({children}) {
 const progress=useDispatchScrollProgress();
 const controls=useRef(null);
 useEffect(()=>{
  const element=controls.current,page=element.closest('.dispatch-page');
  const measure=()=>page?.style.setProperty('--dispatch-controls-height',`${element.getBoundingClientRect().height}px`);
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(element);
  return()=>{observer.disconnect();page?.style.removeProperty('--dispatch-controls-height');};
 },[]);
 return <div ref={controls} className={`dispatch-sticky-controls${progress>0?' has-scrolled':''}`} style={{'--dispatch-scroll':progress}}><DispatchHero/>{children}</div>;
}

export default function DispatchHero() {
 return (
  <header className="dashboard-dispatch-banner dispatch-page-banner dispatch-sticky-hero">
   <Image src="/images/despachos.jpeg" alt="" fill sizes="100vw" className="dashboard-dispatch-photo"/>
   <h1 className="dashboard-dispatch-title">PEDIDOS / DESPACHOS</h1>
  </header>
 );
}
