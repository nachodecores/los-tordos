import DashboardPeriod from './DashboardPeriod';
import {dashboardPeriod,formatQuantity,rankingPeriod} from '@/lib/admin/dashboard.mjs';
import MonthlyChart from './MonthlyChart';
import CustomerRanking from './CustomerRanking';
import {formatDateOnly,formatMoney,formatKg} from '@/lib/commercial/format.mjs';
import {isSetupError} from '@/lib/commercial/errors.mjs';
export default async function CommercialDashboard({supabase,params}){
 const period=dashboardPeriod(params);
 const comparison=rankingPeriod(params);
 const result=period.error?null:await supabase.rpc('commercial_dashboard',{p_start:period.start,p_end:period.end});
 const data=result?.data;
 const [monthly,ranking]=period.error||result?.error?[null,null]:await Promise.all([
  supabase.rpc('commercial_dashboard_monthly',{p_start:period.start,p_end:period.end}),
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),
 ]);
 return <section aria-label="Panel comercial">
  <DashboardPeriod key={`${period.kind}:${period.start}:${period.end}`} period={period} rankingMonth={comparison.month}/>
  {period.error?<p role="alert" className="access-error">{period.error}</p>:result.error?<p role="alert" className="access-error">{isSetupError(result.error)?'Falta habilitar los indicadores en la base de datos.':'No pudimos cargar los indicadores. Intentá nuevamente.'}</p>:<>
   <p className="dashboard-period-caption">Del {formatDateOnly(period.start)} al {formatDateOnly(period.end)}</p>
   {monthly?.error?<p role="alert" className="access-error">{isSetupError(monthly.error)?'Falta habilitar las gráficas mensuales en la base de datos.':'No pudimos cargar las gráficas mensuales.'}</p>:<div className="dashboard-charts"><MonthlyChart key={`count:${period.start}:${period.end}`} rows={monthly?.data??[]} kind="count"/><MonthlyChart key={`kg:${period.start}:${period.end}`} rows={monthly?.data??[]} kind="kg"/></div>}
   <div className="dashboard-income">
    <article className="dashboard-card"><h2>Venta bruta estimada</h2><strong>{formatMoney(data.amount)}</strong><p>Según precios guardados en cada despacho. No indica cobros.</p>{data.pending_values!=='0'&&<p className="dashboard-pending">Parcial: {data.pending_values} registro(s) con pesos o precios pendientes.</p>}</article>
   </div>
   {ranking?.error?<p role="alert" className="access-error">{isSetupError(ranking.error)?'Falta habilitar el ranking en la base de datos.':'No pudimos cargar el ranking de clientes.'}</p>:<CustomerRanking key={comparison.month} rows={ranking?.data??[]} comparison={comparison} period={period}/>}
   <h2 className="dashboard-section-title">Pesos y rendimiento</h2>
   <div className="dashboard-grid dashboard-production-grid">
    {[['provolone','Provo'],['parmesan','Parme']].map(([key,label])=><article key={key} className="dashboard-card cheese-summary"><h2>{label}</h2><dl>
     <div><dt>Peso promedio por horma</dt><dd>{data[key+'_average_kg']===null?'Sin datos':formatKg(data[key+'_average_kg'])+' kg'}</dd></div>
    </dl><p>Promedio sobre {formatQuantity(data[key+'_weighed_count'])} hormas con peso registrado.</p></article>)}
   </div>
   <article className="dashboard-card dashboard-yield"><h2>Rendimiento quesero conjunto estimado</h2><strong>{data.liters_per_kg===null?'Sin datos':`${formatKg(data.liters_per_kg)} lt/kg`}</strong>{data.liters_per_kg!==null?<p>{formatQuantity(data.milk_liters)} lt de leche ÷ {formatKg(data.estimated_production_kg)} kg estimados de queso elaborado.</p>:<p>{data.production_batches==='0'?'No hay elaboraciones en el período.':'Faltan pesos de despacho para estimar los kg elaborados.'}</p>}<p>Incluye ambos quesos. Los kg se estiman con las hormas elaboradas y sus pesos promedio de despacho.</p></article>
   {data.dispatches==='0'&&<p className="commerce-empty">No hay ventas de hormas registradas en este período.</p>}
   <p className="panel-muted">Solo ventas de hormas a clientes. Fundición y salidas internas quedan fuera.</p>
  </>}
 </section>;
}
