"use client";
import {rankCustomers,customerShares} from '@/lib/admin/customer-ranking.mjs';
import {formatKg,formatMoney} from '@/lib/commercial/format.mjs';
export default function CustomerRanking({rows,comparison,period}){
 const ordered=rankCustomers(rows,'kg'),shares=customerShares(rows);
 const partial=rows.some(row=>row.pending_values!=='0');
 const monthLabel=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${comparison.start}T12:00:00Z`));
 return <section className="customer-ranking" aria-label="Ranking de clientes">
  <div className="ranking-heading"><h2>Clientes · {monthLabel}</h2><form method="get" action="/admin" className="ranking-month-filter">
   <input type="hidden" name="period" value={period.kind}/>
   {period.kind==='custom'&&<><input type="hidden" name="from" value={period.start}/><input type="hidden" name="to" value={period.end}/></>}
   <label>Mes de comparación<input type="month" name="ranking_month" required defaultValue={comparison.month} onClick={event=>{try{event.currentTarget.showPicker?.();}catch{/* El selector nativo sigue disponible. */}}}/></label><button type="submit">Comparar</button>
  </form></div>
  <p className="panel-muted">Ordenados de mayor a menor cantidad de kg vendidos.</p>
  {rows.length?<><div className="chart-data-scroll"><table><thead><tr><th scope="col"><span className="commerce-visually-hidden">Posición</span>#</th><th scope="col">Cliente</th><th scope="col" aria-sort="descending">Kg vendidos</th><th scope="col">Facturación estimada</th><th scope="col">% de facturación</th></tr></thead><tbody>{ordered.map((row,index)=><tr key={row.customer_id}><td>{row.kg===null?'—':index+1}</td><th scope="row">{row.name}</th><td>{row.kg===null?'Sin peso':formatKg(row.kg)}{row.pending_weights!=='0'?' *':''}</td><td>{row.amount===null?'Sin valorar':formatMoney(row.amount)}{row.pending_values!=='0'?' *':''}</td><td>{shares.get(row.customer_id)??'—'}{partial&&shares.get(row.customer_id)!==null?' *':''}</td></tr>)}</tbody></table></div>
   {rows.some(row=>row.pending_weights!=='0'||row.pending_values!=='0')&&<p className="dashboard-pending">* Valores parciales por pesos o precios pendientes. El orden y los porcentajes pueden cambiar al completarlos; los valores desconocidos quedan al final.</p>}
   <p className="panel-muted">Porcentaje sobre la facturación estimada conocida del mes. Puede haber diferencias de redondeo.</p>
  </>:<p className="commerce-empty">No hay ventas de hormas a clientes en este mes.</p>}
 </section>;
}
