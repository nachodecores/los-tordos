import {createClient} from '@/lib/supabase/server';
import {rankingPeriod,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import HeaderPriceTicker from './HeaderPriceTicker';
export default async function HeaderPriceMetrics({period}){
 const comparison=period??rankingPeriod({});
 const supabase=await createClient();
 const {data,error}=await supabase.rpc('commercial_dashboard_weighted_prices',{p_start:comparison.start,p_end:comparison.end});
 if(error)return <span className="header-prices-unavailable">Precios no disponibles</span>;
 const items=[['average_price','Promedio Total'],['provolone_price','Promedio Provo'],['parmesan_price','Promedio Parme']].map(([key,label])=>({label,value:data[key]===null?'Sin datos':`$ ${formatDecimal(data[key],0)}/kg`}));
 return <HeaderPriceTicker key={comparison.month} items={items} month={salesMonthLabel(comparison.month)} partial={data.pending_lines!=='0'}/>;
}