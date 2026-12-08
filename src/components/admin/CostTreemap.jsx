"use client";
import {useState} from 'react';
import {costSlices} from '@/lib/admin/costs.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';

const colors=['#56354b','#73536d','#245577','#526b65','#795c39','#655477','#365b68','#815464','#536143','#735e50','#505b79','#746d43','#625764'];
const percent=value=>`${formatDecimal(String(value*100),1)} %`;
// Divide el area en grupos de peso similar, conservando la proporcion de cada costo.
function tiles(items,x=0,y=0,width=100,height=100){
 if(items.length===1)return [{...items[0],x,y,width,height}];
 const total=items.reduce((sum,item)=>sum+item.fraction,0);
 let split=1,weight=items[0].fraction;
 while(split<items.length-1&&Math.abs(weight+items[split].fraction-total/2)<Math.abs(weight-total/2))weight+=items[split++].fraction;
 const ratio=weight/total;
 return width>=height
  ? [...tiles(items.slice(0,split),x,y,width*ratio,height),...tiles(items.slice(split),x+width*ratio,y,width*(1-ratio),height)]
  : [...tiles(items.slice(0,split),x,y,width,height*ratio),...tiles(items.slice(split),x,y+height*ratio,width,height*(1-ratio))];
}
export default function CostTreemap({rows}){
 const [selected,setSelected]=useState(null);
 const slices=costSlices(rows).map((slice,index)=>({...slice,color:colors[index%colors.length]}));
 if(!slices.length)return <p className="commerce-empty">No hay costos mayores a cero para mostrar.</p>;
 const current=slices.find(slice=>slice.id===selected);
 return <figure className="cost-treemap" aria-label="Proporción de costos por concepto">
  <div className="cost-treemap-canvas">
   {tiles(slices).map(tile=><button type="button" key={tile.id} className="cost-treemap-tile" aria-pressed={selected===tile.id}
    aria-label={`${tile.name}: $ ${formatDecimal(tile.amount,0)}, ${percent(tile.fraction)}`}
    onClick={()=>setSelected(previous=>previous===tile.id?null:tile.id)} onKeyDown={event=>{if(event.key==='Escape')setSelected(null);}}
    style={{left:`${tile.x}%`,top:`${tile.y}%`,width:`${tile.width}%`,height:`${tile.height}%`,backgroundColor:tile.color}}>
    <span className="cost-treemap-name">{tile.name}</span><strong>{percent(tile.fraction)}</strong>
    {tile.fraction>=.06&&<span>$ {formatDecimal(tile.amount,0)}</span>}
   </button>)}
  </div>
  {current&&<figcaption className="cost-treemap-detail" role="status" style={{borderColor:current.color}}><strong>{current.name}</strong><span>$ {formatDecimal(current.amount,0)} · {percent(current.fraction)}</span></figcaption>}
 </figure>;
}
