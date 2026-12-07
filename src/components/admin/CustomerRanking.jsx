"use client";
import {useId,useState} from "react";
import CustomerIncomePie from "./CustomerIncomePie";
import {customerTotals,roundedSalesTotals} from '@/lib/admin/customer-ranking.mjs';
import IncomeMonthSelector from './IncomeMonthSelector';
import IndicatorValue from './IndicatorValue';
import {formatDecimal} from '@/lib/commercial/format.mjs';
export default function CustomerRanking({rows,comparison,periodStatus,monthLabel,kgChart}){
 const [kgOpen,setKgOpen]=useState(false);
 const kgChartId=useId();
 const [incomeOpen,setIncomeOpen]=useState(false),incomeId=useId();
 const totals=customerTotals(rows);
 const summary=roundedSalesTotals(totals);

 return <section className="customer-ranking sales-editorial" aria-label="Ventas">
  <div className="ranking-heading"><h2>Ventas</h2><div className="sales-period-controls"><IncomeMonthSelector month={comparison.month} label={monthLabel} periodStatus={periodStatus}/></div></div>
  <dl className="sales-totals sales-ledger">
   <div className="sales-ledger-row sales-ledger-income">
    <dt className="commerce-visually-hidden">Ingreso estimado</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-label="Ingreso estimado" aria-expanded={incomeOpen} aria-controls={incomeId} onClick={()=>setIncomeOpen(previous=>!previous)}><span className="sales-ledger-reading"><span><IndicatorValue value={summary.amount===null?null:formatDecimal(summary.amount,0)} unit="UYU" prefix fallback="Sin valorar" partial={totals.pendingValues}/><small className="sales-tax-note">sin IVA</small></span><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></button>    <div id={incomeId} aria-label="Detalle por cliente" aria-hidden={!incomeOpen} inert={!incomeOpen?true:undefined} className={`sales-kg-chart${incomeOpen?" is-open":""}`}><div className="sales-kg-chart-inner"><CustomerIncomePie rows={rows}/></div></div></dd>
   </div>
   <div className="sales-ledger-row sales-ledger-kg">
    <dt className="commerce-visually-hidden">kg vendidos por mes</dt>
    <dd><button type="button" className="sales-ledger-toggle" aria-label="kg vendidos por mes" aria-expanded={kgOpen} aria-controls={kgChartId} onClick={()=>setKgOpen(previous=>!previous)}>
     <span className="sales-ledger-reading"><IndicatorValue value={summary.kg===null?null:formatDecimal(summary.kg,0)} unit="kg" fallback="Sin peso" partial={totals.pendingWeights}/><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span>
    </button>
    <div id={kgChartId} aria-hidden={!kgOpen} inert={!kgOpen?true:undefined} className={`sales-kg-chart${kgOpen?" is-open":""}`}><div className="sales-kg-chart-inner"><h3 className="sales-expanded-title">kg vendidos por mes</h3>{kgChart}</div></div></dd>
   </div>
  </dl>


   {rows.some(row=>row.pending_weights!=='0'||row.pending_values!=='0')&&<p className="dashboard-pending">* Faltan pesos o precios: los importes y kilos mostrados pueden estar incompletos.</p>}
  {!rows.length&&<p className="commerce-empty">No hay ventas de hormas a clientes en este mes.</p>}
 </section>;
}
