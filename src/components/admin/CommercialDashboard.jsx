import CostsPanel from "./CostsPanel";
import StockDemandCarousel from "./StockDemandCarousel";
import WeeklyDemand from "./WeeklyDemand";
import ProductionShortcut from "./ProductionShortcut";
import DispatchShortcut from "./DispatchShortcut";
import {incomePeriod,salesPeriodStatus,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import {customerTotals} from '@/lib/admin/customer-ranking.mjs';
import CustomerRanking from './CustomerRanking';
import {isSetupError} from '@/lib/commercial/errors.mjs';
import DairyStock from '@/components/production/DairyStock';
import {loadDairyStockData} from '@/lib/production/stock-data.mjs';
import {nextProductionDate} from '@/lib/production/defaults.mjs';
function ReportError({error,label}){return <p role="alert" className="access-error">{isSetupError(error)?`Falta habilitar ${label} en la base de datos.`:`No pudimos cargar ${label}. Intentá nuevamente.`}</p>;}
export default async function CommercialDashboard({supabase,params}){
 const comparison=incomePeriod(params);
 const [monthly,ranking,weekly,stock,costs]=await Promise.all([
  supabase.rpc('commercial_dashboard_monthly_all_dispatches'),
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),
  supabase.rpc('commercial_dashboard_weekly_all_dispatches'),
  loadDairyStockData(supabase),
  supabase.rpc('get_monthly_costs',{p_month:comparison.start}),
 ]);
 const income=ranking.error?null:customerTotals(ranking.data);
 const costPanel=<CostsPanel key={`costs:${comparison.month}`} initial={costs.data} income={income?.amount??null} incomePartial={income?.pendingValues??false} error={costs.error?(isSetupError(costs.error)?'Falta aplicar la migración de Costos en Supabase.':'No pudimos cargar los costos del mes. Intentá nuevamente.'):null}/>;
 return <section className="commercial-dashboard" aria-label="Panel comercial">
  <div className="sales-stock-surface">
  <div className="sales-costs-block">
  {ranking.error?<><ReportError error={ranking.error} label="las ventas"/>{costPanel}</>:<CustomerRanking key={comparison.month} rows={ranking.data} costPanel={costPanel} comparison={comparison} periodStatus={salesPeriodStatus(comparison.month)} monthLabel={salesMonthLabel(comparison.month)}/>}
  </div>
  <DispatchShortcut/>
  <StockDemandCarousel stock={stock.error?<ReportError error={stock.error} label="el stock de quesería"/>:<DairyStock initial={stock.data} today={nextProductionDate(null)}/>} demand={weekly.error?<ReportError error={weekly.error} label="la demanda semanal"/>:<WeeklyDemand rows={weekly.data} monthlyRows={monthly.data??[]} monthlyError={Boolean(monthly.error)}/>}/>
  </div>
  <ProductionShortcut/>

 </section>;
}
