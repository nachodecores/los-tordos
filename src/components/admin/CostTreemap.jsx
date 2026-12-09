"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {costSlices,groupedCostRows} from '@/lib/admin/costs.mjs';
import {treemapTiles} from '@/lib/admin/treemap.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';

const colors=['#56354b','#73536d','#245577','#526b65','#795c39','#655477','#365b68','#815464','#536143','#735e50','#505b79','#746d43','#625764'];
const percent=value=>`${formatDecimal(String(value*100),1)} %`;
export default function CostTreemap({rows}){
 const [selected,setSelected]=useState(null),[anchor,setAnchor]=useState({x:0,y:0});
 const graphic=useRef(null),tooltipId=useId();
 useEffect(()=>{if(!selected)return;function outside(event){if(!graphic.current?.contains(event.target))setSelected(null);}document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[selected]);
 function select(event,id){
  const bounds=graphic.current.getBoundingClientRect(),tile=event.currentTarget.getBoundingClientRect();
  const half=Math.min(300,bounds.width)/2;
  setAnchor({x:Math.max(half,Math.min(bounds.width-half,tile.left-bounds.left+tile.width/2)),y:Math.max(12,tile.top-bounds.top+tile.height/2)});
  setSelected(previous=>previous===id?null:id);
 }
 const grouped=groupedCostRows(rows);
 const slices=costSlices(grouped).map((slice,index)=>({...slice,color:colors[index%colors.length]}));
 if(!slices.length)return <p className="commerce-empty">No hay costos mayores a cero para mostrar.</p>;
 const current=slices.find(slice=>slice.id===selected);
 return <figure ref={graphic} className="cost-treemap" aria-label="Proporción de costos por concepto">
  <div onScroll={()=>setSelected(null)} className="cost-treemap-scroll" tabIndex={0} role="region" aria-label="Gráfico de costos con desplazamiento horizontal"><div className="cost-treemap-canvas">
   {treemapTiles(slices).map(tile=><button type="button" key={tile.id} className="cost-treemap-tile" aria-pressed={selected===tile.id}
    aria-label={`${tile.name}: $ ${formatDecimal(tile.amount,0)}, ${percent(tile.fraction)}`}
    aria-describedby={selected===tile.id?tooltipId:undefined} onClick={event=>select(event,tile.id)} onKeyDown={event=>{if(event.key==='Escape')setSelected(null);}}
    style={{left:`${tile.x}%`,top:`${tile.y}%`,width:`${tile.width}%`,height:`${tile.height}%`,backgroundColor:tile.color}}>
    <span className="cost-treemap-name">{tile.name}</span><strong>{percent(tile.fraction)}</strong>
   </button>)}
  </div></div>
  {current&&<figcaption id={tooltipId} className="cost-treemap-detail cost-treemap-tooltip" role="tooltip" style={{borderColor:current.color,left:anchor.x,top:anchor.y}}><strong>{current.name}</strong><span>$ {formatDecimal(current.amount,0)} · {percent(current.fraction)}</span><ul>{grouped.find(group=>group.key===current.id)?.items.map(item=><li key={item.key}><span>{item.label}</span><strong>{item.amount===null?'Sin monto':`$ ${formatDecimal(item.amount,0)}`}</strong></li>)}</ul></figcaption>}
 </figure>;
}
