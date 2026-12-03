import {incomePeriod,formatQuantity} from '@/lib/admin/dashboard.mjs';
import MonthlyChart from './MonthlyChart';
import CustomerRanking from './CustomerRanking';
import {formatKg} from '@/lib/commercial/format.mjs';
import {isSetupError} from '@/lib/commercial/errors.mjs';
function ReportError({error,label}){return <p role="alert" className="access-error">{isSetupError(error)?`Falta habilitar ${label} en la base de datos.`:`No pudimos cargar ${label}. Intentá nuevamente.`}</p>;}
export default async function CommercialDashboard({supabase,params}){
 const comparison=incomePeriod(params);
 const [monthly,ranking,weekly,weights]=await Promise.all([
  supabase.rpc('commercial_dashboard_monthly_all_dispatches'),
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),
  supabase.rpc('commercial_dashboard_weekly_all_dispatches'),
  supabase.rpc('commercial_dashboard_historical_weights'),
 ]);
 const weightData=weights.data;
 return <section aria-label="Panel comercial">
  <div className="dashboard-charts">
   {weekly.error?<ReportError error={weekly.error} label="la gráfica semanal"/>:<MonthlyChart key={`weekly-all:${weekly.data.length}:${weekly.data[0]?.period_start??''}:${weekly.data.at(-1)?.period_end??''}`} rows={weekly.data} kind="count" frequency="week"/>}
   {monthly.error?<ReportError error={monthly.error} label="la gráfica mensual"/>:<MonthlyChart key={`kg-all:${monthly.data.length}:${monthly.data[0]?.period_start??''}:${monthly.data.at(-1)?.period_end??''}`} rows={monthly.data} kind="kg" chartType="stacked"/>}
  </div>
  {ranking.error?<ReportError error={ranking.error} label="el ranking de clientes"/>:<CustomerRanking key={comparison.month} rows={ranking.data} comparison={comparison}/>}
  <h2 className="dashboard-section-title">Pesos promedio históricos</h2>
  {weights.error?<ReportError error={weights.error} label="los pesos promedio"/>:<div className="dashboard-grid dashboard-production-grid">
   {[['provolone','Provo'],['parmesan','Parme']].map(([key,label])=><article key={key} className="dashboard-card cheese-summary"><h2>{label}</h2><dl><div><dt>Peso promedio por horma</dt><dd>{weightData[key+'_average_kg']===null?'Sin datos':formatKg(weightData[key+'_average_kg'])+' kg'}</dd></div></dl><p>Sobre {formatQuantity(weightData[key+'_weighed_count'])} hormas con peso registrado en todo el histórico de despachos.</p></article>)}
  </div>}
  <p className="panel-muted">Gráficas y pesos promedio: histórico completo de despachos. Venta estimada y ranking: ventas de hormas a clientes del mes elegido, sin Fundición ni salidas internas.</p>
 </section>;
}
