"use client";
import {useId,useState} from 'react';
import MonthlyChart from '@/components/admin/MonthlyChart';

export default function DispatchHistoryChart({rows=[],monthlyRows=[],weeklyError=false,monthlyError=false}){
 const [open,setOpen]=useState(false),[metric,setMetric]=useState('count'),[frequency,setFrequency]=useState('week'),id=useId();
 const error=frequency==='week'?weeklyError:monthlyError;
 return <section className="dispatch-history-chart" aria-label="Histórico de despachos">
  <h2><button type="button" className="stock-history-toggle" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>Histórico de despachos</button></h2>
  <div id={id} aria-hidden={!open} inert={!open} className={`stock-animated-details${open?' is-open':''}`}><div className="stock-animated-details-inner demand-weekly-chart">
   <div className="demand-chart-controls"><div role="group" aria-label="Unidad del histórico">{[['count','Hormas'],['kg','kg']].map(([value,label])=><button key={value} type="button" aria-pressed={metric===value} onClick={()=>setMetric(value)}>{label}</button>)}</div><div role="group" aria-label="Período del histórico">{[['week','Semana'],['month','Mes']].map(([value,label])=><button key={value} type="button" aria-pressed={frequency===value} onClick={()=>setFrequency(value)}>{label}</button>)}</div></div>
   {error?<p role="alert">No pudimos cargar el histórico. Revisá que esté aplicada la migración de acceso al histórico de despachos.</p>:<MonthlyChart key={`${metric}:${frequency}`} rows={frequency==='week'?rows:monthlyRows} kind={metric} frequency={frequency} chartType={metric==='kg'?'stacked':'line'} hideHeading/>}
  </div></div>
 </section>;
}
