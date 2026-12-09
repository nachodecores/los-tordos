"use client";
import {costSlices,groupedCostRows} from '@/lib/admin/costs.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
function scale(maximum){
 if(maximum<=0)return {step:1,ceiling:4};
 const raw=maximum/4,base=10**Math.floor(Math.log10(raw)),ratio=raw/base;
 const step=Math.max(1,(ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*base);
 return {step,ceiling:Math.ceil(maximum/step)*step};
}
export default function CostBars({rows:sourceRows}){
 const rows=groupedCostRows(sourceRows);
 const slices=costSlices(rows),shares=new Map(slices.map(row=>[row.id,row.fraction])),positions=new Map(slices.map((row,index)=>[row.id,index]));
 const ordered=[...rows].sort((a,b)=>(positions.get(a.key)??Number.MAX_SAFE_INTEGER)-(positions.get(b.key)??Number.MAX_SAFE_INTEGER)||a.sort_order-b.sort_order);
 const maximum=Math.max(0,...rows.map(row=>Number(row.amount??0))),{ceiling}=scale(maximum);
 const percentage=value=>new Intl.NumberFormat('es-UY',{minimumFractionDigits:1,maximumFractionDigits:1}).format(value*100)+' %';
 return <figure className="cost-horizontal-chart" aria-label="Costos por concepto: importe en pesos y porcentaje del total">
  <ol>{ordered.map(row=><li key={row.key}>
   <div className="cost-horizontal-caption"><span>{row.label}</span><strong>{row.amount===null?'Sin monto':`$ ${formatDecimal(row.amount,0)}`}</strong></div>
   <div className="cost-bar-with-share"><div className="cost-x-track" aria-hidden="true"><span style={{width:`${Number(row.amount??0)/ceiling*100}%`}}/></div><small style={{left:`${Number(row.amount??0)/ceiling*100}%`}}>{row.amount===null?'—':percentage(shares.get(row.key)??0)}</small></div>
  </li>)}</ol>
 </figure>;
}
