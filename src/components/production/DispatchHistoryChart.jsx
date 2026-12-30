"use client";
import {useEffect,useId,useState} from 'react';
import dynamic from 'next/dynamic';
import {loadDispatchChart} from '@/app/admin/results/actions';
const MonthlyChart=dynamic(()=>import('@/components/admin/MonthlyChart'));
export default function DispatchHistoryChart(){
 const [open,setOpen]=useState(false),[metric,setMetric]=useState('count'),[frequency,setFrequency]=useState('week'),id=useId();
 const [cache,setCache]=useState({});
 const result=cache[frequency];
 useEffect(()=>{
  if(!open||result)return;
  let active=true;
  loadDispatchChart(frequency).then(value=>{if(active)setCache(previous=>({...previous,[frequency]:value}));})
   .catch(()=>{if(active)setCache(previous=>({...previous,[frequency]:{error:'No pudimos cargar el histórico de despachos.'}}));});
  return()=>{active=false;};
 },[open,frequency,result]);
 return <section className="dispatch-history-chart" aria-label="Histórico de despachos">
  <h2><button type="button" className="stock-history-toggle" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>Histórico de despachos</button></h2>
  <div id={id} aria-hidden={!open} inert={!open} className={`stock-animated-details${open?' is-open':''}`}><div className="stock-animated-details-inner demand-weekly-chart">
   {open&&<div className="demand-chart-controls"><div role="group" aria-label="Unidad del histórico">{[['count','Hormas'],['kg','kg']].map(([value,label])=><button key={value} type="button" aria-pressed={metric===value} onClick={()=>setMetric(value)}>{label}</button>)}</div><div role="group" aria-label="Período del histórico">{[['week','Semana'],['month','Mes']].map(([value,label])=><button key={value} type="button" aria-pressed={frequency===value} onClick={()=>setFrequency(value)}>{label}</button>)}</div></div>}
   {open&&!result?<p role="status">Cargando histórico…</p>:result?.error?<p role="alert">{result.error} <button type="button" onClick={()=>setCache(previous=>{const next={...previous};delete next[frequency];return next;})}>Reintentar</button></p>:result?.data&&<MonthlyChart key={`${metric}:${frequency}`} rows={result.data} kind={metric} frequency={frequency} chartType={metric==='kg'?'stacked':'line'} hideHeading/>}
  </div></div>
 </section>;
}
