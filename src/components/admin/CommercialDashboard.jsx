import {loadPendingWeek} from '@/lib/production/pending-week.mjs';
import CostsPanel from './CostsPanel';
import StockDemandCarousel from './StockDemandCarousel';
import WeeklyDemand from './WeeklyDemand';
import {incomePeriod,salesPeriodStatus,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import CustomerRanking from './CustomerRanking';
import {isSetupError} from '@/lib/commercial/errors.mjs';
import DairyStock from '@/components/production/DairyStock';
import {loadDairyStockData} from '@/lib/production/stock-data.mjs';
import {nextProductionDate} from '@/lib/production/defaults.mjs';
import DispatchHistoryChart from '@/components/production/DispatchHistoryChart';
function ReportError({error,label}){return <p role="alert" className="access-error">{isSetupError(error)?`Falta habilitar ${label} en la base de datos.`:`No pudimos cargar ${label}. Intentá nuevamente.`}</p>;}
export default async function CommercialDashboard({supabase,params,view='results',canManageStock=true}){
 if(view==='stocks'&&!canManageStock){
  const stock=await loadDairyStockData(supabase);
  return <section className="commercial-dashboard dashboard-stock-page" aria-label="Stocks"><div className="sales-stock-surface"><div className="stock-dispatch-surface">{stock.error?<ReportError error={stock.error} label="el stock de quesería"/>:<DairyStock initial={stock.data} today={nextProductionDate(null)} canManage={false}/>}</div></div></section>;
 }
 if(view==='stocks'){
  const [stock,pendingWeek]=await Promise.all([
   loadDairyStockData(supabase),loadPendingWeek(supabase),
  ]);
  return <section className="commercial-dashboard dashboard-stock-page" aria-label="Stocks"><div className="sales-stock-surface"><div className="stock-dispatch-surface">
   <StockDemandCarousel stock={stock.error?<ReportError error={stock.error} label="el stock de quesería"/>:<DairyStock initial={stock.data} today={nextProductionDate(null)}/>} demand={pendingWeek.error?<ReportError error={pendingWeek.error} label="los pedidos del último despacho"/>:<WeeklyDemand pendingWeek={pendingWeek.data}/>}/>
  </div></div></section>;
 }
 const comparison=incomePeriod(params);
 const [ranking,costs,prices,unitCosts,weekly,monthly]=await Promise.all([
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),supabase.rpc('get_monthly_costs',{p_month:comparison.start}),
  supabase.rpc('commercial_dashboard_weighted_prices',{p_start:comparison.start,p_end:comparison.end}),
  supabase.rpc('commercial_dashboard_unit_costs',{p_month:comparison.start}),
  supabase.rpc('commercial_dashboard_weekly_all_dispatches'),supabase.rpc('commercial_dashboard_monthly_all_dispatches'),
 ]);
 const costPanel=<CostsPanel key={`costs:${comparison.month}`} initial={costs.data} unitCosts={unitCosts.data} unitCostsError={Boolean(unitCosts.error)} error={costs.error?(isSetupError(costs.error)?'Falta aplicar la migración de Costos en Supabase.':'No pudimos cargar los costos del mes. Intentá nuevamente.'):null}/>;
 return <section className="commercial-dashboard dashboard-results-page" aria-label="Resultados"><div className="sales-stock-surface"><div className="sales-costs-block">
  {ranking.error?<><ReportError error={ranking.error} label="las ventas"/>{costPanel}</>:<CustomerRanking key={comparison.month} rows={ranking.data} prices={prices.data} pricesError={Boolean(prices.error)} costPanel={costPanel} costTotal={costs.error?null:costs.data?.total??null} costPartial={Boolean(costs.data?.missing_count)} comparison={comparison} periodStatus={salesPeriodStatus(comparison.month)} monthLabel={salesMonthLabel(comparison.month)}/>}
 </div></div><DispatchHistoryChart rows={weekly.data??[]} monthlyRows={monthly.data??[]} weeklyError={Boolean(weekly.error)} monthlyError={Boolean(monthly.error)}/></section>;
}
