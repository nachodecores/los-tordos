"use client";
import {useEffect,useId,useState} from 'react';
import dynamic from 'next/dynamic';
import {loadIncomePrices} from '@/app/admin/results/actions';
const CustomerIncomeTreemap=dynamic(()=>import('./CustomerIncomeTreemap'));
import {customerTotals} from '@/lib/admin/customer-ranking.mjs';
import IncomeMonthSelector from './IncomeMonthSelector';
import IndicatorValue from './IndicatorValue';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import {costMargin} from '@/lib/admin/costs.mjs';
import CheeseAverages from './CheeseAverages';
export default function CustomerRanking({rows,comparison,periodStatus,monthLabel,costPanel,costTotal=null,costPartial=false}){
 const [incomeOpen,setIncomeOpen]=useState(false),incomeId=useId();
 const totals=customerTotals(rows);
 const [requested,setRequested]=useState(false),[prices,setPrices]=useState(null),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!requested)return;
  let active=true;
  loadIncomePrices(comparison.month).then(result=>{if(active)setPrices(result);}).catch(()=>{if(active)setPrices({error:'No pudimos cargar los precios promedio.'});});
  return()=>{active=false;};
 },[requested,comparison.month,attempt]);

 const margin=costMargin(totals.amount,costTotal),negative=margin?.startsWith('-');

 return <section className="customer-ranking sales-editorial" aria-label="Ventas">
  <div className="ranking-heading"><div className="sales-period-controls"><IncomeMonthSelector month={comparison.month} label={monthLabel} periodStatus={periodStatus}/></div><div className={`sales-month-margin${margin===null?'':negative?' is-negative':Number(margin)>0?' is-positive':''}`} aria-label="Margen del mes" title="Ventas menos costos, calculado sin redondear"><span>Margen</span><strong>{margin===null?'Sin datos':`${negative?'-':Number(margin)>0?'+':''}$ ${formatDecimal(margin.replace('-',''),0)}${totals.pendingValues||costPartial?' *':''}`}</strong></div></div>
  <dl className="sales-totals sales-ledger">
   <div className="sales-ledger-row sales-ledger-income">
    <dt className="commerce-visually-hidden">Ingreso estimado</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-label="Ingreso estimado" aria-expanded={incomeOpen} aria-controls={incomeId} onClick={()=>{setIncomeOpen(previous=>!previous);setRequested(true);}}><span className="sales-inline-title">Ventas</span><span className="sales-ledger-reading"><span><IndicatorValue value={totals.amount===null?null:formatDecimal(totals.amount,0)} unit="UYU" prefix fallback="Sin valorar" partial={totals.pendingValues}/><small className="sales-tax-note">sin IVA</small></span><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></button>    <div id={incomeId} aria-label="Detalle por cliente" aria-hidden={!incomeOpen} inert={!incomeOpen?true:undefined} className={`sales-kg-chart${incomeOpen?" is-open":""}`}><div className="sales-kg-chart-inner">{requested&&<><CustomerIncomeTreemap rows={rows}/>{!prices?<p role="status">Cargando precios…</p>:prices.error?<p role="alert">{prices.error} <button type="button" onClick={()=>{setPrices(null);setAttempt(value=>value+1);}}>Reintentar</button></p>:<CheeseAverages data={prices.data}/>}</>}</div></div></dd>
   </div>
   {costPanel&&<div className="sales-ledger-row sales-ledger-costs"><dt className="commerce-visually-hidden">Costos</dt><dd>{costPanel}</dd></div>}
  </dl>


   {rows.some(row=>row.pending_weights!=='0'||row.pending_values!=='0')&&<p className="dashboard-pending">* Faltan pesos o precios: los importes y kilos mostrados pueden estar incompletos.</p>}
  {!rows.length&&<p className="commerce-empty">No hay ventas de hormas a clientes en este mes.</p>}
 </section>;
}
