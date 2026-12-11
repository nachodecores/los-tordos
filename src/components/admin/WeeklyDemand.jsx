"use client";
import {useId,useState,useRef,useLayoutEffect} from "react";
import PanelIcon from "./PanelIcon";
import CheeseQuantities from '@/components/production/CheeseQuantities';
import {formatQuantity} from '@/lib/admin/dashboard.mjs';
export default function WeeklyDemand({pendingWeek}){

 const infoButton=useRef(null),infoTooltip=useRef(null),[popupPosition,setPopupPosition]=useState();
 function positionTooltip(){const button=infoButton.current,popup=infoTooltip.current;if(!button||!popup||!popup.matches(":popover-open"))return;const anchor=button.getBoundingClientRect(),width=popup.offsetWidth,height=popup.offsetHeight,left=Math.max(12,Math.min(window.innerWidth-width-12,anchor.left+anchor.width/2-width/2)),below=anchor.bottom+10+height<=window.innerHeight-12;setPopupPosition({left,top:below?anchor.bottom+10:Math.max(12,anchor.top-height-10),"--info-arrow-left":`${Math.max(10,Math.min(width-18,anchor.left+anchor.width/2-left-4))}px`,"--info-arrow-top":below?"-5px":`${height-5}px`,"--info-arrow-rotation":below?"45deg":"225deg"});}
 const heading=useRef(null),title=useRef(null),[infoPosition,setInfoPosition]=useState();
 useLayoutEffect(()=>{let disposed=false;function position(){if(disposed||!heading.current||!title.current)return;const svg=title.current,box=svg.querySelector("text").getBBox(),bounds=svg.getBoundingClientRect(),parent=heading.current.getBoundingClientRect(),scale=bounds.width/400;setInfoPosition({left:bounds.left-parent.left+box.x*scale-34,top:bounds.top-parent.top+(box.y+box.height/2)*scale});}const observer=new ResizeObserver(position);observer.observe(title.current);document.fonts.ready.then(position);return()=>{disposed=true;observer.disconnect();};},[]);
 const infoId=useId();
 const values=Object.fromEntries(['provolone','parmesan'].map(key=>[key,formatQuantity(pendingWeek[key])]));
 return <section className="weekly-demand-section" aria-label="Total del último despacho pendiente">
  <div className="dispatch-toolbar dispatch-page-heading stock-section-heading"><div className="panel-page-heading" ref={heading}><button type="button" ref={infoButton} className="demand-info-button" style={infoPosition} popoverTarget={infoId} aria-label="Qué pedidos se incluyen"><PanelIcon name="info"/></button><div ref={infoTooltip} id={infoId} popover="auto" className="demand-info-tooltip" style={popupPosition} onToggle={positionTooltip}>Total del despacho más reciente, incluyendo las filas ya entregadas. Vuelve a cero cuando se marca todo el despacho como entregado.</div><h2 className="stock-demand-heading" aria-label="PEDIDOS"><svg ref={title} className="stock-title-lettering" viewBox="0 0 400 100" aria-hidden="true" focusable="false"><text x="400" y="100" textAnchor="end" fontSize="94" letterSpacing="-7">PEDIDOS</text></svg></h2></div></div>
  <div className="dairy-stock-visuals dairy-cheese-panel-compact"><div className="dairy-stock-current-label">ESTA SEMANA</div><CheeseQuantities values={values}/></div>
 </section>;
}