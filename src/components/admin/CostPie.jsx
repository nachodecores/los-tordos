"use client";
import {useEffect,useRef,useState} from 'react';
import {costSlices} from '@/lib/admin/costs.mjs';
import {formatMoney} from '@/lib/commercial/format.mjs';
const colors=['#56354b','#a87c9d','#2455a4','#d8ae39','#478b87','#9270b1','#b56d55','#b8afa4','#315d6e','#8b6141','#526843','#9b525e','#766345'];
const percentage=value=>`${new Intl.NumberFormat("es-UY",{minimumFractionDigits:1,maximumFractionDigits:1}).format(value*100)} %`;
// Limita la precision SVG para evitar diferencias trigonométricas entre Node y navegadores móviles.
const point=(angle,radius=104)=>[120+radius*Math.cos(angle),120+radius*Math.sin(angle)].map(value=>Number(value.toFixed(5)));
export default function CostPie({rows}){
 const slices=costSlices(rows),[selected,setSelected]=useState(null),graphic=useRef(null);
 useEffect(()=>{if(selected===null)return;function outside(event){if(!graphic.current?.contains(event.target))setSelected(null);}document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);},[selected]);
 if(!slices.length)return <p className="commerce-empty">No hay costos mayores a cero para mostrar la distribución.</p>;

 const current=selected===null?null:slices[selected];
 const tooltipAngle=current?-Math.PI/2+(slices.slice(0,selected).reduce((sum,item)=>sum+item.fraction,0)+current.fraction/2)*2*Math.PI:0;
 const tooltipPoint=point(tooltipAngle,slices.length===1?0:68);
 return <figure className="income-pie-layout" aria-label="Costos por concepto">
  <div ref={graphic} className="income-pie-graphic"><svg viewBox="0 0 240 240" role="group" aria-label="Distribución de costos por concepto">
   {slices.map((slice,index)=>{
    const angle=-Math.PI/2+slices.slice(0,index).reduce((sum,item)=>sum+item.fraction,0)*2*Math.PI;
    const start=point(angle),end=point(angle+slice.fraction*2*Math.PI);
    const props={fill:colors[index],stroke:'#f5f3ed',strokeWidth:2,opacity:selected===null||selected===index?1:.5,tabIndex:0,role:'button','aria-label':`${slice.name}: ${formatMoney(slice.amount)}, ${percentage(slice.fraction)}`,onFocus:()=>setSelected(index),onBlur:()=>setSelected(null),onClick:()=>setSelected(index),onKeyDown:event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(index);}if(event.key==='Escape')setSelected(null);}};
    return slices.length===1?<circle key={slice.id} cx="120" cy="120" r="104" {...props}/>:<path key={slice.id} d={`M120 120L${start.join(' ')}A104 104 0 ${slice.fraction>.5?1:0} 1 ${end.join(' ')}Z`} {...props}/>;
   })}
   {slices.map((slice,index)=>{
    const angle=-Math.PI/2+(slices.slice(0,index).reduce((sum,item)=>sum+item.fraction,0)+slice.fraction/2)*2*Math.PI;
    if(slice.fraction<0.04)return null;
    const radius=slices.length===1?0:68;
    const [x,y]=point(angle,radius);

    return <text key={`percent-${slice.id}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="income-pie-percent" fill={[1,3,4,7].includes(index)?'#331b30':'#fffdf6'} aria-hidden="true">{percentage(slice.fraction)}</text>;
   })}
  </svg>{current&&<div className="income-pie-tooltip" role="tooltip" style={{left:`${tooltipPoint[0]/240*100}%`,top:`${tooltipPoint[1]/240*100}%`,backgroundColor:colors[selected],color:[1,3,4,7].includes(selected)?"#331b30":"#fffdf6"}}><strong>{current.name}</strong><span>{formatMoney(current.amount)}</span><span>{percentage(current.fraction)}</span></div>}</div>

 </figure>;
}