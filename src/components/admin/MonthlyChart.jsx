"use client";
import {useEffect,useRef,useState} from 'react';
import {formatQuantity} from '@/lib/admin/dashboard.mjs';
import {formatKg} from "@/lib/commercial/format.mjs";
const shortMonth=value=>new Intl.DateTimeFormat('es-UY',{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(`${value}T12:00:00Z`));
const fullMonth=value=>new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}T12:00:00Z`));
const configurations={
 count:[{key:'provolone_count',label:'Provolone',color:'#986b09',dash:undefined},{key:'parmesan_count',label:'Parmesano',color:'#63345d',dash:'7 4'}],
 kg:[{key:'provolone_kg',label:'Provolone',color:'#986b09',dash:undefined},{key:'parmesan_kg',label:'Parmesano',color:'#63345d',dash:'7 4'},{key:'total_kg',label:'Total',color:'#317260',dash:'2 4'}],
};
function axisStep(value){const base=10**Math.floor(Math.log10(value));const ratio=value/base;return (ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*base;}
function segments(rows,key,x,y){
 const paths=[];let points=[];
 rows.forEach((row,index)=>{if(row[key]===null){if(points.length)paths.push(points.join(' '));points=[];}else points.push(`${x(index)},${y(Number(row[key]))}`);});
 if(points.length)paths.push(points.join(' '));return paths;
}
export default function MonthlyChart({rows,kind}){
 const container=useRef(null),[width,setWidth]=useState(640),[selected,setSelected]=useState(rows.length-1);
 useEffect(()=>{const observer=new ResizeObserver(entries=>setWidth(Math.max(280,Math.floor(entries[0].contentRect.width))));observer.observe(container.current);return()=>observer.disconnect();},[]);
 const series=configurations[kind],unit=kind==='kg'?'kg':'hormas';
 const max=Math.max(1,...rows.flatMap(row=>series.map(({key})=>row[key]===null?0:Number(row[key]))));
 const step=kind==='count'?Math.max(1,axisStep(max/4)):axisStep(max/4),ceiling=step*4;
 const left=54,right=18,top=16,bottom=216,plotWidth=width-left-right;
 const x=index=>rows.length===1?left+plotWidth/2:left+index*plotWidth/(rows.length-1);
 const y=value=>bottom-value/ceiling*(bottom-top);
 const stride=Math.ceil(rows.length/Math.max(2,Math.floor(plotWidth/68)));
 const current=rows[selected]??rows.at(-1);
 const formatted=(value,pending=false)=>value===null?'Sin peso':`${kind==='kg'?formatKg(value):formatQuantity(value)} ${unit}${pending&&kind==='kg'?' *':''}`;
 const title=kind==='count'?'Hormas por mes':'Kg por mes';
 return <section className="monthly-chart" aria-label={title}>
  <h2>{title}</h2>
  <ul className="chart-legend">{series.map(item=><li key={item.key}><span style={{borderColor:item.color,borderStyle:item.dash?'dashed':'solid'}}/>{item.label}</li>)}</ul>
  <div ref={container} className="chart-canvas">
   <svg width="100%" height="260" viewBox={`0 0 ${width} 260`} role="img" aria-label={`${title}. Seleccioná un punto para ver el mes; los datos también están en la tabla inferior.`}>
    {[0,1,2,3,4].map(tick=><g key={tick}><line x1={left} x2={width-right} y1={y(tick*step)} y2={y(tick*step)} stroke="#ded6c6"/><text x={left-8} y={y(tick*step)+4} textAnchor="end" fontSize="11" fill="#71636c">{new Intl.NumberFormat('es-UY',{notation:'compact',minimumFractionDigits:kind==='kg'?2:0,maximumFractionDigits:kind==='kg'?2:0}).format(tick*step)}</text></g>)}
    {rows.map((row,index)=>(index===0||index===rows.length-1||(index%stride===0&&rows.length-1-index>=stride))&&<text key={row.month} x={x(index)} y="244" textAnchor={index===0?'start':index===rows.length-1?'end':'middle'} fontSize="12" fill="#71636c">{shortMonth(row.month)}</text>)}
    {current&&<line x1={x(Math.min(selected,rows.length-1))} x2={x(Math.min(selected,rows.length-1))} y1={top} y2={bottom} stroke="#b8a99a" strokeDasharray="3 4"/>}
    {series.map(item=><g key={item.key}>
     {segments(rows,item.key,x,y).map((points,index)=><polyline key={index} points={points} fill="none" stroke={item.color} strokeWidth="2.5" strokeDasharray={item.dash}/>)}
     {rows.map((row,index)=>row[item.key]!==null&&<g key={row.month}><circle cx={x(index)} cy={y(Number(row[item.key]))} r={selected===index?5:3.5} fill={item.color}/><circle cx={x(index)} cy={y(Number(row[item.key]))} r="12" fill="transparent" tabIndex={0} role="button" aria-label={`${fullMonth(row.month)}, ${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`} onFocus={()=>setSelected(index)} onMouseEnter={()=>setSelected(index)} onClick={()=>setSelected(index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(index);}}}><title>{fullMonth(row.month)} · {item.label}: {formatted(row[item.key],row.pending_weights!=='0')}</title></circle></g>)}
    </g>)}
   </svg>
  </div>
  {current&&<div className="chart-month-values" aria-live="polite"><strong>{fullMonth(current.month)}</strong>{series.map(item=><span key={item.key}>{item.label}: <b>{formatted(current[item.key],current.pending_weights!=='0')}</b></span>)}</div>}
  {kind==='kg'&&rows.some(row=>row.pending_weights!=='0')&&<p className="dashboard-pending">* Hay pesos pendientes: los kg conocidos son parciales. “Sin peso” deja un hueco en la gráfica.</p>}
  <details className="chart-data"><summary>Ver datos por mes</summary><div className="chart-data-scroll"><table><thead><tr><th scope="col">Mes</th>{series.map(item=><th scope="col" key={item.key}>{item.label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.month}><th scope="row">{shortMonth(row.month)}</th>{series.map(item=><td key={item.key}>{formatted(row[item.key],row.pending_weights!=='0')}</td>)}</tr>)}</tbody></table></div></details>
 </section>;
}
