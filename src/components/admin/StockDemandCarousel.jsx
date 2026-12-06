"use client";
import {useRef,useState} from 'react';
export default function StockDemandCarousel({stock,demand}){
 const track=useRef(null),[active,setActive]=useState(0);
 function go(index){const element=track.current;if(!element)return;const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;element.scrollTo({left:element.children[index].offsetLeft,behavior:reduce?'instant':'smooth'});}
 return <div className="stock-demand-carousel">
  <div ref={track} className="stock-demand-track" role="region" aria-label="Stock actual y demanda semanal" tabIndex={0} onScroll={event=>{const element=event.currentTarget;setActive(element.scrollLeft>(element.scrollWidth-element.clientWidth)/2?1:0);}} onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();go(event.key==='ArrowRight'?1:0);}}}>
   <div className="stock-demand-slide" inert={active!==0?true:undefined}>{stock}</div>
   <div className="stock-demand-slide" inert={active!==1?true:undefined}>{demand}</div>
  </div>
  <div className="stock-demand-pages" aria-label="Vistas de stock">{['Stock actual','Demanda semanal'].map((label,index)=><button key={label} type="button" aria-label={label} aria-pressed={active===index} onClick={()=>go(index)}><span/></button>)}</div>
 </div>;
}