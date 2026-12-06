"use client";
import {recentWeeklyAverages} from "@/lib/admin/weekly-averages.mjs";
import {formatQuantity} from "@/lib/admin/dashboard.mjs";
import {useId,useState} from "react";
import Link from "next/link";
import LinkLoading from "./LinkLoading";
import {rankCustomers,customerShares,customerTotals,roundedSalesTotals} from '@/lib/admin/customer-ranking.mjs';
import IncomeMonthSelector from './IncomeMonthSelector';
import IndicatorValue from './IndicatorValue';
import {formatKg,formatMoney,formatDecimal} from '@/lib/commercial/format.mjs';
export default function CustomerRanking({rows,comparison,periodStatus,monthLabel,kgChart,weeklyChart,weeklyRows}){
 const [kgOpen,setKgOpen]=useState(false);
 const kgChartId=useId();
 const [incomeOpen,setIncomeOpen]=useState(false),incomeId=useId();
 const [weeklyOpen,setWeeklyOpen]=useState(false),weeklyChartId=useId();
 const averages=recentWeeklyAverages(weeklyRows);
 const ordered=rankCustomers(rows,'kg'),shares=customerShares(rows),totals=customerTotals(rows);
 const summary=roundedSalesTotals(totals);
 const partial=rows.some(row=>row.pending_values!=='0');
 return <section className="customer-ranking sales-editorial" aria-label="Ventas">
  <div className="ranking-heading"><h2>Ventas</h2><div className="sales-period-controls"><IncomeMonthSelector month={comparison.month} label={monthLabel} periodStatus={periodStatus}/></div></div>
  <dl className="sales-totals sales-ledger">
   <div className="sales-ledger-row">
    <dt className="commerce-visually-hidden">Kg vendidos</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-expanded={kgOpen} aria-controls={kgChartId} onClick={()=>setKgOpen(previous=>!previous)}>
     <span className="sales-ledger-label">Kg vendidos</span><span className="sales-ledger-reading"><IndicatorValue value={summary.kg===null?null:formatDecimal(summary.kg,0)} unit="kg" fallback="Sin peso" partial={totals.pendingWeights}/><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span>
    </button>
    <div id={kgChartId} aria-hidden={!kgOpen} inert={!kgOpen?true:undefined} className={`sales-kg-chart${kgOpen?" is-open":""}`}><div className="sales-kg-chart-inner">{kgChart}</div></div></dd>
   </div>
   <div className="sales-ledger-row sales-ledger-income">
    <dt className="commerce-visually-hidden">Ingreso estimado</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-expanded={incomeOpen} aria-controls={incomeId} onClick={()=>setIncomeOpen(previous=>!previous)}><span className="sales-ledger-label">Ingreso estimado</span><span className="sales-ledger-reading"><span><IndicatorValue value={summary.amount===null?null:formatDecimal(summary.amount,0)} unit="UYU" prefix fallback="Sin valorar" partial={totals.pendingValues}/><small className="sales-tax-note">sin IVA</small></span><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></button>    <div id={incomeId} aria-label="Detalle por cliente" aria-hidden={!incomeOpen} inert={!incomeOpen?true:undefined} className={`sales-kg-chart${incomeOpen?" is-open":""}`}><div className="sales-kg-chart-inner"><div className="chart-data-scroll"><table><thead><tr><th scope="col"><span className="commerce-visually-hidden">Posición</span>#</th><th scope="col">Cliente</th><th scope="col" aria-sort="descending">Kg vendidos</th><th scope="col">Facturación estimada</th><th scope="col">% de facturación</th></tr></thead><tbody>{ordered.map((row,index)=><tr key={row.customer_id}><td>{row.kg===null?'—':index+1}</td><th scope="row">{row.name}</th><td>{row.kg===null?'Sin peso':formatKg(row.kg)}{row.pending_weights!=='0'?' *':''}</td><td>{row.amount===null?'Sin valorar':formatMoney(row.amount)}{row.pending_values!=='0'?' *':''}</td><td>{shares.get(row.customer_id)??'—'}{partial&&shares.get(row.customer_id)!==null?' *':''}</td></tr>)}</tbody><tfoot><tr><th scope="row" colSpan={2}>TOTAL</th><td>{totals.kg===null?'Sin peso':formatKg(totals.kg)}{totals.pendingWeights?' *':''}</td><td>{totals.amount===null?'Sin valorar':formatMoney(totals.amount)}{totals.pendingValues?' *':''}</td><td>{totals.amount!==null&&Number(totals.amount)>0?'100 %':'—'}{totals.pendingValues&&totals.amount!==null&&Number(totals.amount)>0?' *':''}</td></tr></tfoot></table></div></div></div></dd>
   </div>
   <div className="sales-ledger-row sales-weekly-card">
    <dt className="commerce-visually-hidden">Promedio semanal de hormas</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-expanded={weeklyOpen} aria-controls={weeklyChartId} onClick={()=>setWeeklyOpen(previous=>!previous)}>
     <span className="sales-ledger-label">Promedio semanal<small className="sales-weekly-period">{averages.weeks?`Últimas ${averages.weeks} ${averages.weeks===1?'semana':'semanas'}`:'Sin semanas registradas'}</small></span>
     <span className="sales-ledger-reading"><span className="sales-weekly-values">{[['provolone','Provo'],['parmesan','Parme']].map(([key,label])=><span key={key}><span className="sales-weekly-label">{label}</span><IndicatorValue value={averages[key]===null?null:formatQuantity(averages[key])} fallback="Sin datos"/></span>)}</span><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span>
    </button>
    <div id={weeklyChartId} aria-hidden={!weeklyOpen} inert={!weeklyOpen?true:undefined} className={`sales-kg-chart${weeklyOpen?" is-open":""}`}><div className="sales-kg-chart-inner">{weeklyChart}</div></div></dd>
   </div>
  </dl>


   {rows.some(row=>row.pending_weights!=='0'||row.pending_values!=='0')&&<p className="dashboard-pending">* Faltan pesos o precios: los importes y kilos mostrados pueden estar incompletos.</p>}
  {!rows.length&&<p className="commerce-empty">No hay ventas de hormas a clientes en este mes.</p>}
  <Link href="/admin/dairy-customers" className="sales-wholesale-link">Clientes por mayor<LinkLoading/></Link>
 </section>;
}
