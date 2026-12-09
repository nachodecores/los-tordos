"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {customerIncomeSlices} from '@/lib/admin/customer-income-pie.mjs';
import {treemapTiles} from '@/lib/admin/treemap.mjs';
import {formatMoney,formatKg,formatDecimal} from '@/lib/commercial/format.mjs';
const colors=['#56354b','#73536d','#245577','#526b65','#795c39'];
const percentage=value=>`${formatDecimal(String(value*100),1)} %`;
export default function CustomerIncomeTreemap({rows}){
 const graphic=useRef(null),id=useId();
 const [selected,setSelected]=useState(null),[anchor,setAnchor]=useState({x:0,y:0});
 useEffect(()=>{if(!selected)return;function outside(event){if(!graphic.current?.contains(event.target))setSelected(null);}document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[selected]);
 const slices=customerIncomeSlices(rows).map((slice,index)=>({...slice,color:colors[index]}));
 if(!slices.length)return <p className="commerce-empty">No hay importes disponibles para mostrar la distribución.</p>;
 const current=slices.find(slice=>slice.id===selected);
 function select(event,key){
  const bounds=graphic.current.getBoundingClientRect(),tile=event.currentTarget.getBoundingClientRect(),half=Math.min(300,bounds.width)/2;
  setAnchor({x:Math.max(half,Math.min(bounds.width-half,tile.left-bounds.left+tile.width/2)),y:tile.top-bounds.top+tile.height/2});
  setSelected(previous=>previous===key?null:key);
 }
 return <figure ref={graphic} className="cost-treemap income-treemap" aria-label="Ingreso estimado por cliente">
  <div className="cost-treemap-scroll" role="region" aria-label="Ingresos por cliente con desplazamiento horizontal" tabIndex={0} onScroll={event=>{if(event.target===event.currentTarget)setSelected(null);}}><div className="cost-treemap-canvas">
   {treemapTiles(slices).map(tile=><button type="button" key={tile.id} className="cost-treemap-tile" aria-pressed={selected===tile.id} aria-describedby={selected===tile.id?id:undefined} aria-label={`${tile.name}: ${formatMoney(tile.amount)}, ${percentage(tile.fraction)}`} onClick={event=>select(event,tile.id)} onKeyDown={event=>{if(event.key==='Escape')setSelected(null);}} style={{left:`${tile.x}%`,top:`${tile.y}%`,width:`${tile.width}%`,height:`${tile.height}%`,backgroundColor:tile.color}}><span className="cost-treemap-name">{tile.name}</span><strong>{percentage(tile.fraction)}</strong></button>)}
  </div></div>
  {current&&<figcaption id={id} role="tooltip" className="cost-treemap-detail cost-treemap-tooltip" style={{left:anchor.x,top:anchor.y,borderColor:current.color}}><strong>{current.name}</strong><span>{percentage(current.fraction)}</span><span>{current.kg===null?'Sin peso':`${formatKg(current.kg)} kg${current.pendingWeights?' *':''}`}</span><strong>{formatMoney(current.amount)}</strong>{current.id==='other-customers'&&<ul className="income-treemap-customers">{current.customers.map(customer=><li key={customer.customer_id}><span>{customer.name}<small>{customer.kg===null?'Sin peso':`${formatKg(customer.kg)} kg${customer.pending_weights!=='0'?' *':''}`}</small></span><strong>{formatMoney(customer.amount)}</strong></li>)}</ul>}</figcaption>}
 </figure>;
}
