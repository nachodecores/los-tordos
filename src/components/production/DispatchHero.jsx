'use client';
import Image from 'next/image';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {dispatchHeaderState} from '@/lib/production/dispatch-header-state.mjs';

function useDispatchScrollProgress() {
 const [progress,setProgress]=useState(0);
 useEffect(()=>{
  let frame,current=0,touching=false,changedInGesture=false,startY=0,canExpand=true;
  const update=()=>{
   if(document.querySelector('dialog:modal'))return;
   const next=dispatchHeaderState(current,Math.max(0,window.scrollY),{gestureLocked:touching&&changedInGesture,canExpand});
   if(next===current)return;
   current=next;
   if(touching)changedInGesture=true;
   if(next===1)canExpand=false;
   setProgress(next);
  };
  const onScroll=()=>{
   if(frame!==undefined)return;
   frame=requestAnimationFrame(()=>{frame=undefined;update();});
  };
  const touchStart=event=>{touching=true;changedInGesture=false;startY=event.touches[0]?.clientY??0;canExpand=false;};
  const touchMove=event=>{
   const distance=(event.touches[0]?.clientY??startY)-startY;
   if(Math.abs(distance)>8)canExpand=distance>0;
   onScroll();
  };
  const touchEnd=()=>{touching=false;changedInGesture=false;if(canExpand)onScroll();};
  const wheel=event=>{if(event.deltaY!==0){canExpand=event.deltaY<0;onScroll();}};
  const key=event=>{
   if(['Home','ArrowUp','PageUp'].includes(event.key)||(event.key===' '&&event.shiftKey)){canExpand=true;onScroll();}
   else if(['End','ArrowDown','PageDown',' '].includes(event.key))canExpand=false;
  };
  update();
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('touchstart',touchStart,{passive:true});
  window.addEventListener('touchmove',touchMove,{passive:true});
  window.addEventListener('touchend',touchEnd,{passive:true});
  window.addEventListener('touchcancel',touchEnd,{passive:true});
  window.addEventListener('wheel',wheel,{passive:true});
  window.addEventListener('keydown',key);
  return()=>{
   window.removeEventListener('scroll',onScroll);window.removeEventListener('touchstart',touchStart);
   window.removeEventListener('touchmove',touchMove);window.removeEventListener('touchend',touchEnd);
   window.removeEventListener('touchcancel',touchEnd);window.removeEventListener('wheel',wheel);
   window.removeEventListener('keydown',key);if(frame!==undefined)cancelAnimationFrame(frame);
  };
 },[]);
 return progress;
}

export function DispatchControls({children}) {
 const progress=useDispatchScrollProgress();
 const controls=useRef(null);
 useLayoutEffect(()=>{
  const element=controls.current,page=element.closest('.dispatch-page');
  const pager=element.querySelector('.dispatch-date-pager');
  const measure=()=>{
   page?.style.setProperty('--dispatch-controls-height',`${element.getBoundingClientRect().height}px`);
   if(pager){
    const holder=pager.parentElement,padding=parseFloat(getComputedStyle(holder).paddingLeft)||0;
    element.style.setProperty('--dispatch-date-offset',`${Math.max(0,(holder.clientWidth-pager.offsetWidth)/2-padding)}px`);
   }
  };
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(element);
  if(pager)observer.observe(pager);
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
