"use client";
import {useEffect,useRef,useState} from 'react';
import {formatQuantity} from '@/lib/admin/dashboard.mjs';
import {formatKg,formatDateOnly} from "@/lib/commercial/format.mjs";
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
export default function MonthlyChart({rows,kind,frequency='month',chartType='line'}){
 const container=useRef(null),[width,setWidth]=useState(640),[selected,setSelected]=useState(rows.length-1);
 useEffect(()=>{const observer=new ResizeObserver(entries=>setWidth(Math.max(280,Math.floor(entries[0].contentRect.width))));observer.observe(container.current);return()=>observer.disconnect();},[]);
 const series=configurations[kind],unit=kind==='kg'?'kg':'hormas';
 const stacked=chartType==='stacked'&&kind==='kg';
 const plottedSeries=stacked?series.filter(item=>item.key!=='total_kg'):series;
 const weekly=frequency==='week',dateKey=weekly?'week_start':'month';
 const shortLabel=row=>weekly?formatDateOnly(row.period_start):shortMonth(row.month);
 const fullLabel=row=>weekly?`${formatDateOnly(row.period_start)} al ${formatDateOnly(row.period_end)}`:fullMonth(row.month);
 const max=stacked?Math.max(1,...rows.map(row=>plottedSeries.reduce((sum,item)=>sum+Number(row[item.key]??0),0))):Math.max(1,...rows.flatMap(row=>series.map(({key})=>row[key]===null?0:Number(row[key]))));
 const fixedWeekly=weekly&&kind==='count';
 const step=fixedWeekly?10:kind==='count'?Math.max(1,axisStep(max/4)):axisStep(max/4),ceiling=fixedWeekly?130:step*4;
 const ticks=Array.from({length:Math.round(ceiling/step)+1},(_,index)=>index);
 const height=fixedWeekly||stacked?340:260;
 const left=54,right=18,top=16,bottom=height-44,plotWidth=width-left-right;
 const x=index=>stacked?left+(index+0.5)*plotWidth/rows.length:rows.length===1?left+plotWidth/2:left+index*plotWidth/(rows.length-1);
 const barWidth=Math.min(56,plotWidth/Math.max(1,rows.length)*0.65);
 const y=value=>bottom-value/ceiling*(bottom-top);
 const stride=Math.ceil(rows.length/Math.max(2,Math.floor(plotWidth/68)));
 const current=rows[selected]??rows.at(-1);
 const formatted=(value,pending=false)=>value===null?'Sin peso':`${kind==='kg'?formatKg(value):formatQuantity(value)} ${unit}${pending&&kind==='kg'?' *':''}`;
 const title=kind==='count'?weekly?'Hormas por semana':'Hormas por mes':'Kg por mes';
 return <section className="monthly-chart" aria-label={title}>
  <h2>{title}</h2>
  {weekly&&<p className="panel-muted">Todos los despachos, del primero al más reciente, incluidas salidas internas. Semanas de lunes a domingo. Este histórico no depende del filtro de período.</p>}
  {stacked&&<p className="panel-muted">Todos los despachos históricos, hasta el más reciente. Cada barra suma Provo y Parme; no depende del filtro de período.</p>}
  <ul className="chart-legend">{plottedSeries.map(item=><li key={item.key}><span style={{borderColor:item.color,borderStyle:!stacked&&item.dash?'dashed':'solid'}}/>{item.label}</li>)}</ul>
  <div ref={container} className="chart-canvas">
   <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. Seleccioná un punto para ver ${weekly?'la semana':'el mes'}; los datos también están en la tabla inferior.`}>
    {ticks.map(tick=><g key={tick}><line x1={left} x2={width-right} y1={y(tick*step)} y2={y(tick*step)} stroke="#ded6c6"/><text x={left-8} y={y(tick*step)+4} textAnchor="end" fontSize="11" fill="#71636c">{new Intl.NumberFormat('es-UY',{notation:'compact',minimumFractionDigits:kind==='kg'?2:0,maximumFractionDigits:kind==='kg'?2:0}).format(tick*step)}</text></g>)}
    {rows.map((row,index)=>(index===0||index===rows.length-1||(index%stride===0&&rows.length-1-index>=stride))&&<text key={row[dateKey]} x={x(index)} y={height-16} textAnchor={index===0?'start':index===rows.length-1?'end':'middle'} fontSize="12" fill="#71636c">{shortLabel(row)}</text>)}
    {current&&<line x1={x(Math.min(selected,rows.length-1))} x2={x(Math.min(selected,rows.length-1))} y1={top} y2={bottom} stroke="#b8a99a" strokeDasharray="3 4"/>}
    {stacked?rows.map((row,index)=>{
     let accumulated=0;
     const label=`${fullLabel(row)}. ${series.map(item=>`${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`).join('. ')}`;
     return <g key={row[dateKey]} role="button" tabIndex={0} aria-label={label} onFocus={()=>setSelected(index)} onMouseEnter={()=>setSelected(index)} onClick={()=>setSelected(index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(index);}}}>
      <title>{label}</title>
      {plottedSeries.map(item=>{const value=Number(row[item.key]??0),base=accumulated;accumulated+=value;return row[item.key]===null?null:<rect key={item.key} data-series={item.key} x={x(index)-barWidth/2} y={y(accumulated)} width={barWidth} height={Math.max(0,y(base)-y(accumulated))} fill={item.color} opacity={selected===index?1:0.85}/>;})}
      <rect x={x(index)-barWidth/2} y={top} width={barWidth} height={bottom-top} fill="transparent"/>
     </g>;
    }):series.map(item=><g key={item.key}>
     {segments(rows,item.key,x,y).map((points,index)=><polyline key={index} points={points} fill="none" stroke={item.color} strokeWidth="2.5" strokeDasharray={item.dash}/>)}
     {rows.map((row,index)=>row[item.key]!==null&&<g key={row[dateKey]}><circle cx={x(index)} cy={y(Number(row[item.key]))} r={selected===index?5:3.5} fill={item.color}/><circle cx={x(index)} cy={y(Number(row[item.key]))} r="12" fill="transparent" tabIndex={0} role="button" aria-label={`${fullLabel(row)}, ${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`} onFocus={()=>setSelected(index)} onMouseEnter={()=>setSelected(index)} onClick={()=>setSelected(index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(index);}}}><title>{`${fullLabel(row)} · ${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`}</title></circle></g>)}
    </g>)}
   </svg>
  </div>
  {current&&<div className="chart-month-values" aria-live="polite"><strong>{fullLabel(current)}</strong>{series.map(item=><span key={item.key}>{item.label}: <b>{formatted(current[item.key],current.pending_weights!=='0')}</b></span>)}</div>}
  {kind==='kg'&&rows.some(row=>row.pending_weights!=='0')&&<p className="dashboard-pending">{stacked?'* Hay pesos pendientes: las barras muestran solo los kg conocidos y pueden ser parciales.':'* Hay pesos pendientes: los kg conocidos son parciales. “Sin peso” deja un hueco en la gráfica.'}</p>}
  <details className="chart-data"><summary>Ver datos por {weekly?'semana':'mes'}</summary><div className="chart-data-scroll"><table><thead><tr><th scope="col">{weekly?'Semana':'Mes'}</th>{series.map(item=><th scope="col" key={item.key}>{item.label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row[dateKey]}><th scope="row">{shortLabel(row)}</th>{series.map(item=><td key={item.key}>{formatted(row[item.key],row.pending_weights!=='0')}</td>)}</tr>)}</tbody></table></div></details>
 </section>;
}
