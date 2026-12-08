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
export default function MonthlyChart({rows,kind,frequency='month',chartType='line',hideHeading=false}){
 const container=useRef(null),[containerWidth,setWidth]=useState(640),[selected,setSelected]=useState(rows.length-1);
 useEffect(()=>{const observer=new ResizeObserver(entries=>setWidth(Math.max(280,Math.floor(entries[0].contentRect.width))));observer.observe(container.current);return()=>observer.disconnect();},[]);
 const [tooltip,setTooltip]=useState(null);
 const kgTooltip=useRef(null),[tooltipWidth,setTooltipWidth]=useState(232);
 const series=configurations[kind],unit=kind==='kg'?'kg':'hormas';
 const stacked=chartType==='stacked'&&kind==='kg';
 const plottedSeries=stacked?series.filter(item=>item.key!=='total_kg'):series;
 const weekly=frequency==='week',dateKey=weekly?'week_start':'month';
 const shortLabel=row=>weekly?formatDateOnly(row.period_start):shortMonth(row.month);
 const fullLabel=row=>weekly?`${formatDateOnly(row.period_start)} al ${formatDateOnly(row.period_end)}`:fullMonth(row.month);
 const max=stacked?Math.max(1,...rows.map(row=>plottedSeries.reduce((sum,item)=>sum+Number(row[item.key]??0),0))):Math.max(1,...rows.flatMap(row=>series.map(({key})=>row[key]===null?0:Number(row[key]))));
 const fixedWeekly=weekly&&kind==='count';
 const step=fixedWeekly?10:kind==='kg'?200:Math.max(1,axisStep(max/4)),ceiling=fixedWeekly?130:kind==='kg'?Math.ceil(max/step)*step:step*4;
 const ticks=Array.from({length:Math.round(ceiling/step)+1},(_,index)=>index);
 const width=weekly?Math.max(containerWidth,72+Math.max(0,rows.length-1)*72):containerWidth;
 useEffect(()=>{if(weekly&&container.current)container.current.scrollLeft=container.current.scrollWidth;},[weekly,width]);
 useEffect(()=>{if(stacked&&tooltip&&kgTooltip.current){const lengths=[...kgTooltip.current.querySelectorAll('text')].map(text=>text.getComputedTextLength());setTooltipWidth(Math.min(width-8,Math.ceil(Math.max(0,...lengths))+42));}},[stacked,tooltip,width]);
 const height=fixedWeekly?(containerWidth<=600?280:310):stacked?(containerWidth<=600?220:310):240;
 const left=54,right=18,top=16,bottom=height-44,plotWidth=width-left-right;
 const x=index=>stacked?left+(index+0.5)*plotWidth/rows.length:rows.length===1?left+plotWidth/2:left+index*plotWidth/(rows.length-1);
 const barWidth=Math.min(56,plotWidth/Math.max(1,rows.length)*0.65);
 const y=value=>bottom-value/ceiling*(bottom-top);
 const stride=Math.ceil(rows.length/Math.max(2,Math.floor(plotWidth/68)));
 const current=rows[selected]??rows.at(-1);
 const formatted=(value,pending=false)=>value===null?'Sin peso':`${kind==='kg'?formatKg(value):formatQuantity(value)} ${unit}${pending&&kind==='kg'?' *':''}`;
 const showPoint=(index,key)=>{setSelected(index);if(kind==='count')setTooltip({index,key});};
 const showBar=index=>{setSelected(index);setTooltip({index});};
 const tooltipRow=tooltip?rows[tooltip.index]:null;
 const title=kind==='count'?weekly?'Hormas por semana':'Hormas por mes':weekly?'Kg por semana':'Kg por mes';
 return <section className="monthly-chart" aria-label={title}>
  {!hideHeading&&!stacked&&!fixedWeekly&&<div className="chart-heading"><h2>{title}</h2>
  <ul className="chart-legend">{plottedSeries.map(item=><li key={item.key}><span aria-hidden="true" style={{backgroundColor:item.color}}/>{item.key.startsWith('provolone')?'Provo':item.key.startsWith('parmesan')?'Parme':item.label}</li>)}</ul></div>}
  <div className={fixedWeekly?"chart-scroll-frame":""}>
  <div ref={container} className={weekly?'chart-canvas chart-canvas-weekly':'chart-canvas'}>
   <svg width={weekly?width:"100%"} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. Seleccioná un punto para ver ${weekly?'la semana':'el mes'}; los valores se muestran al seleccionar.`}>
    {ticks.map(tick=><g key={tick}><line x1={left} x2={width-right} y1={y(tick*step)} y2={y(tick*step)} stroke={fixedWeekly&&[20,90].includes(tick*step)?(tick*step===90?"#986b09":"#63345d"):"#ded6c6"} strokeOpacity={fixedWeekly&&[20,90].includes(tick*step)?0.45:1} strokeWidth={fixedWeekly&&[20,90].includes(tick*step)?2:1}/>{!weekly&&<text x={left-8} y={y(tick*step)+4} textAnchor="end" fontSize="11" fontWeight={fixedWeekly&&[20,90].includes(tick*step)?700:400} fill={fixedWeekly&&[20,90].includes(tick*step)?(tick*step===90?"#986b09":"#63345d"):"#71636c"}>{new Intl.NumberFormat('es-UY',{maximumFractionDigits:0}).format(tick*step)}</text>}</g>)}
    {rows.map((row,index)=>(fixedWeekly||index===0||index===rows.length-1||(index%stride===0&&rows.length-1-index>=stride))&&<g key={row[dateKey]}>{fixedWeekly&&<line x1={x(index)} x2={x(index)} y1={bottom} y2={bottom+6} stroke="#71636c"/>}<text x={x(index)} y={height-16} textAnchor={index===0?'start':index===rows.length-1?'end':'middle'} fontSize="12" fill="#71636c">{shortLabel(row)}</text></g>)}
    {current&&<line x1={x(Math.min(selected,rows.length-1))} x2={x(Math.min(selected,rows.length-1))} y1={top} y2={bottom} stroke="#b8a99a" strokeDasharray="3 4"/>}
    {stacked?rows.map((row,index)=>{
     let accumulated=0;
     const label=`${fullLabel(row)}. ${series.map(item=>`${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`).join('. ')}`;
     return <g key={row[dateKey]} role="button" tabIndex={0} aria-label={label} onFocus={()=>showBar(index)} onBlur={()=>setTooltip(null)} onMouseEnter={()=>showBar(index)} onMouseLeave={()=>setTooltip(null)} onClick={()=>showBar(index)} onKeyDown={event=>{if(event.key==='Escape')setTooltip(null);if(event.key==='Enter'||event.key===' '){event.preventDefault();showBar(index);}}}>

      {plottedSeries.map(item=>{const value=Number(row[item.key]??0),base=accumulated;accumulated+=value;return row[item.key]===null?null:<rect key={item.key} data-series={item.key} x={x(index)-barWidth/2} y={y(accumulated)} width={barWidth} height={Math.max(0,y(base)-y(accumulated))} fill={item.color} opacity={selected===index?1:0.85}/>;})}
      <rect x={x(index)-barWidth/2} y={top} width={barWidth} height={bottom-top} fill="transparent"/>
     </g>;
    }):series.map(item=><g key={item.key}>
     {segments(rows,item.key,x,y).map((points,index)=><polyline key={index} points={points} fill="none" stroke={item.color} strokeWidth="2.5" strokeDasharray={item.dash}/>)}
     {rows.map((row,index)=>row[item.key]!==null&&<g key={row[dateKey]}><circle cx={x(index)} cy={y(Number(row[item.key]))} r={selected===index?5:3.5} fill={item.color}/><circle cx={x(index)} cy={y(Number(row[item.key]))} r="12" fill="transparent" tabIndex={0} role="button" aria-label={`${fullLabel(row)}, ${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`} onFocus={()=>showPoint(index,item.key)} onBlur={()=>setTooltip(null)} onMouseEnter={()=>showPoint(index,item.key)} onMouseLeave={()=>setTooltip(null)} onClick={()=>showPoint(index,item.key)} onKeyDown={event=>{if(event.key==='Escape')setTooltip(null);if(event.key==='Enter'||event.key===' '){event.preventDefault();showPoint(index,item.key);}}}>{kind!=='count'&&<title>{`${fullLabel(row)} · ${item.label}: ${formatted(row[item.key],row.pending_weights!=='0')}`}</title>}</circle></g>)}
    </g>)}
    {kind==='count'&&tooltipRow&&<g className={`chart-count-tooltip${tooltip.key==="parmesan_count"?" chart-count-tooltip-parmesan":""}`} role="tooltip" pointerEvents="none" transform={`translate(${Math.max(4,Math.min(width-124,x(tooltip.index)-60))},${Math.max(4,y(Number(tooltipRow[tooltip.key]))-58)})`}><rect width="120" height="48" rx="6"/><text x="60" y="18" textAnchor="middle" style={{fontSize:12}}>{series.find(item=>item.key===tooltip.key)?.label}</text><text x="60" y="36" textAnchor="middle">{formatQuantity(tooltipRow[tooltip.key])}</text></g>}
    {stacked&&tooltipRow&&<g ref={kgTooltip} className="chart-kg-tooltip" role="tooltip" pointerEvents="none" transform={`translate(${Math.max(4,Math.min(width-tooltipWidth-4,x(tooltip.index)-tooltipWidth/2))},${Math.max(4,y(plottedSeries.reduce((sum,item)=>sum+Number(tooltipRow[item.key]??0),0))-94)})`}><rect width={tooltipWidth} height="88" rx="6"/><line x1="12" x2={tooltipWidth-12} y1="56" y2="56" stroke="#63345d" strokeOpacity="0.3"/>{series.map((item,index)=><g key={item.key}><rect className="chart-tooltip-swatch" x="12" y={13+index*23+(index===2?6:0)} width="8" height="8" style={{fill:item.color,stroke:"none"}}/><text x={tooltipWidth-12} y={22+index*23+(index===2?6:0)} textAnchor="end">{item.label}: {tooltipRow[item.key]===null?'Sin peso':`${new Intl.NumberFormat('es-UY',{maximumFractionDigits:0}).format(Number(tooltipRow[item.key]))} kg${tooltipRow.pending_weights!=='0'?' *':''}`}</text></g>)}</g>}
   </svg>
  </div>
  {weekly&&<svg className="chart-fixed-y-axis" width={left} height={height} viewBox={`0 0 ${left} ${height}`} aria-label={`Escala de ${unit}`}><rect width={left} height={height} fill="#fffdf6"/>{ticks.map(tick=><g key={tick}><text x={left-8} y={y(tick*step)+4} textAnchor="end" fontSize="11" fontWeight={fixedWeekly&&[20,90].includes(tick*step)?700:400} fill={fixedWeekly&&tick*step===90?"#986b09":fixedWeekly&&tick*step===20?"#63345d":"#71636c"}>{tick*step}</text><line x1={left-4} x2={left} y1={y(tick*step)} y2={y(tick*step)} stroke="#b8a99a"/></g>)}<line x1={left-.5} x2={left-.5} y1={top} y2={bottom} stroke="#b8a99a"/></svg>}
  </div>
  {!hideHeading&&!fixedWeekly&&kind!=="kg"&&current&&<div className={kind==="kg"?"chart-month-values chart-kg-values":"chart-month-values"} aria-live="polite">{kind!=="kg"&&<strong>{fullLabel(current)}</strong>}{series.map(item=><span key={item.key}>{item.label}: <b>{formatted(current[item.key],current.pending_weights!=='0')}</b></span>)}</div>}
  {kind==='kg'&&rows.some(row=>row.pending_weights!=='0')&&<p className="dashboard-pending">{stacked?'* Hay pesos pendientes: las barras muestran solo los kg conocidos y pueden ser parciales.':'* Hay pesos pendientes: los kg conocidos son parciales. “Sin peso” deja un hueco en la gráfica.'}</p>}
 </section>;
}
