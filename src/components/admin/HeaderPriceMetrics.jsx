import {createClient} from '@/lib/supabase/server';
import {rankingPeriod,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import {customerTotals} from '@/lib/admin/customer-ranking.mjs';
import {costMargin} from '@/lib/admin/costs.mjs';
import {amountPerKg} from '@/lib/admin/per-kg.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import HeaderPriceTicker from './HeaderPriceTicker';
export default async function HeaderPriceMetrics({period}){
 const comparison=period??rankingPeriod({});
 const supabase=await createClient();
 const [sales,costs]=await Promise.all([
  supabase.rpc('commercial_dashboard_customers',{p_start:comparison.start,p_end:comparison.end}),
  supabase.rpc('get_monthly_costs',{p_month:comparison.start}),
 ]);
 if(sales.error)return <span className="header-prices-unavailable">Indicadores no disponibles</span>;
 const totals=customerTotals(sales.data??[]),cost=costs.error?null:costs.data?.total??null;
 const values=[['Precio venta ponderado',amountPerKg(totals.amount,totals.kg)],['Costo promedio',amountPerKg(cost,totals.kg)],['Margen',amountPerKg(costMargin(totals.amount,cost),totals.kg)]];
 const items=values.map(([label,amount])=>({label,value:amount===null?'Sin datos':`${amount.startsWith('-')?'−':''}$ ${formatDecimal(amount.replace('-',''),0)}/kg`}));
 return <HeaderPriceTicker key={comparison.month} items={items} month={salesMonthLabel(comparison.month).replace(/ \d{4}$/,'')} partial={totals.pendingWeights||totals.pendingValues||Boolean(costs.data?.missing_count)}/>;
}