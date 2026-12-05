"use client";
import {rankCustomers,customerShares,customerTotals,roundedSalesTotals} from '@/lib/admin/customer-ranking.mjs';
import IncomeMonthSelector from './IncomeMonthSelector';
import IndicatorValue from './IndicatorValue';
import {formatKg,formatMoney,formatDecimal} from '@/lib/commercial/format.mjs';
export default function CustomerRanking({rows,comparison,periodStatus,monthLabel}){
 const ordered=rankCustomers(rows,'kg'),shares=customerShares(rows),totals=customerTotals(rows);
 const summary=roundedSalesTotals(totals);
 const partial=rows.some(row=>row.pending_values!=='0');
 return <section className="customer-ranking" aria-label="Ventas">
  <div className="ranking-heading"><h2>Ventas</h2><div className="sales-period-controls"><IncomeMonthSelector month={comparison.month} label={monthLabel} periodStatus={periodStatus}/></div></div>
  <dl className="sales-totals"><div><dt className="commerce-visually-hidden">Total kg vendidos</dt><dd><IndicatorValue value={summary.kg===null?null:formatDecimal(summary.kg,0)} unit="kg" fallback="Sin peso" partial={totals.pendingWeights}/></dd></div><div><dt className="commerce-visually-hidden">Facturación estimada</dt><dd><IndicatorValue value={summary.amount===null?null:formatDecimal(summary.amount,0)} unit="UYU" prefix fallback="Sin valorar" partial={totals.pendingValues}/><small className="sales-tax-note">sin IVA</small></dd></div></dl>
  <details className="sales-client-details"><summary>Detalle por cliente</summary>
  <div className="chart-data-scroll"><table><thead><tr><th scope="col"><span className="commerce-visually-hidden">Posición</span>#</th><th scope="col">Cliente</th><th scope="col" aria-sort="descending">Kg vendidos</th><th scope="col">Facturación estimada</th><th scope="col">% de facturación</th></tr></thead><tbody>{ordered.map((row,index)=><tr key={row.customer_id}><td>{row.kg===null?'—':index+1}</td><th scope="row">{row.name}</th><td>{row.kg===null?'Sin peso':formatKg(row.kg)}{row.pending_weights!=='0'?' *':''}</td><td>{row.amount===null?'Sin valorar':formatMoney(row.amount)}{row.pending_values!=='0'?' *':''}</td><td>{shares.get(row.customer_id)??'—'}{partial&&shares.get(row.customer_id)!==null?' *':''}</td></tr>)}</tbody><tfoot><tr><th scope="row" colSpan={2}>TOTAL</th><td>{totals.kg===null?'Sin peso':formatKg(totals.kg)}{totals.pendingWeights?' *':''}</td><td>{totals.amount===null?'Sin valorar':formatMoney(totals.amount)}{totals.pendingValues?' *':''}</td><td>{totals.amount!==null&&Number(totals.amount)>0?'100 %':'—'}{totals.pendingValues&&totals.amount!==null&&Number(totals.amount)>0?' *':''}</td></tr></tfoot></table></div>
  </details>
   {rows.some(row=>row.pending_weights!=='0'||row.pending_values!=='0')&&<p className="dashboard-pending">* Faltan pesos o precios: los importes y kilos mostrados pueden estar incompletos.</p>}
  {!rows.length&&<p className="commerce-empty">No hay ventas de hormas a clientes en este mes.</p>}
 </section>;
}
