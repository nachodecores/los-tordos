"use client";
import {useRef,useState} from 'react';
import {StockCarouselContext} from './StockCarouselContext';
export default function StockDemandCarousel({stock,demand}){
 const track=useRef(null),lastScroll=useRef(0),[active,setActive]=useState(0),[open,setOpen]=useState(null);
 const [detailsTarget,setDetailsTarget]=useState(null);
 function closeDetails(){setOpen(null);track.current?.querySelectorAll("[popover]:popover-open").forEach(popup=>popup.hidePopover());}
 function go(index){if(index!==active)closeDetails();const element=track.current;if(!element)return;const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;element.scrollTo({left:element.children[index].offsetLeft,behavior:reduce?'instant':'smooth'});}
 return <StockCarouselContext.Provider value={{open,setOpen,detailsTarget}}><div className="stock-demand-carousel">
  <div ref={track} className="stock-demand-track" role="region" aria-label="Stock actual y demanda semanal" tabIndex={0} onScroll={event=>{if(event.target!==event.currentTarget)return;const element=event.currentTarget;if(Math.abs(element.scrollLeft-lastScroll.current)>1)closeDetails();lastScroll.current=element.scrollLeft;setActive(element.scrollLeft>(element.scrollWidth-element.clientWidth)/2?1:0);}} onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();go(event.key==='ArrowRight'?1:0);}}}>
   <div className="stock-demand-slide" inert={active!==0?true:undefined}>{stock}</div>
   <div className="stock-demand-slide" inert={active!==1?true:undefined}>{demand}</div>
  </div>
  <div className="stock-demand-pages" aria-label="Vistas de stock">{['Stock actual','Demanda semanal'].map((label,index)=><button key={label} type="button" aria-label={label} aria-pressed={active===index} onClick={()=>go(index)}><span/></button>)}</div>
 </div><div ref={setDetailsTarget} className="dairy-stock-external-history"/></StockCarouselContext.Provider>;
}
