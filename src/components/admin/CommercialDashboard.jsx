import ProductionShortcut from "./ProductionShortcut";
import DispatchShortcut from "./DispatchShortcut";
import {incomePeriod,salesPeriodStatus,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import MonthlyChart from './MonthlyChart';
import CustomerRanking from './CustomerRanking';
import {isSetupError} from '@/lib/commercial/errors.mjs';
import DairyStock from '@/components/production/DairyStock';
import {loadDairyStockData} from '@/lib/production/stock-data.mjs';
import {nextProductionDate} from '@/lib/production/defaults.mjs';
function ReportError({error,label}){return <p role="alert" className="access-error">{isSetupError(error)?`Falta habilitar ${label} en la base de datos.`:`No pudimos cargar ${label}. Intentá nuevamente.`}</p>;}
export default async function CommercialDashboard({supabase,params}){
 const comparison=incomePeriod(params);
 const [monthly,ranking,weekly,stock]=await Promise.all([
  supabase.rpc('commercial_dashboard_monthly_all_dispatches'),
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),
  supabase.rpc('commercial_dashboard_weekly_all_dispatches'),
  loadDairyStockData(supabase),
 ]);
 return <section aria-label="Panel comercial">
  {ranking.error?<ReportError error={ranking.error} label="las ventas"/>:<CustomerRanking key={comparison.month} rows={ranking.data} comparison={comparison} periodStatus={salesPeriodStatus(comparison.month)} monthLabel={salesMonthLabel(comparison.month)} weeklyRows={weekly.error?null:weekly.data} weeklyChart={weekly.error?<ReportError error={weekly.error} label="la gráfica semanal"/>:<MonthlyChart key={`weekly-all:${weekly.data.length}:${weekly.data[0]?.period_start??''}:${weekly.data.at(-1)?.period_end??''}`} rows={weekly.data} kind="count" frequency="week"/>} kgChart={monthly.error?<ReportError error={monthly.error} label="la gráfica mensual"/>:<MonthlyChart key={`kg-all:${monthly.data.length}:${monthly.data[0]?.period_start??''}:${monthly.data.at(-1)?.period_end??''}`} rows={monthly.data} kind="kg" chartType="stacked"/>}/>}
  {stock.error?<ReportError error={stock.error} label="el stock de quesería"/>:<DairyStock initial={stock.data} today={nextProductionDate(null)}/>}
  <DispatchShortcut/>
  <ProductionShortcut/>

 </section>;
}
