'use server';
import {requireActor} from '@/lib/auth/access';
import {historyCursor} from '@/lib/production/dispatch-history.mjs';
import {rankingPeriod} from '@/lib/admin/dashboard.mjs';
function validMonth(month){return typeof month==='string'&&/^\d{4}-\d{2}$/.test(month)&&historyCursor(`${month}-01`);}
export async function loadIncomePrices(month){
 const {supabase}=await requireActor({permission:'costs.manage'});
 if(!validMonth(month))return {error:'El mes no es válido.'};
 const period=rankingPeriod({ranking_month:month});
 const {data,error}=await supabase.rpc('commercial_dashboard_weighted_prices',{p_start:period.start,p_end:period.end});
 return error?{error:'No pudimos cargar los precios promedio.'}:{data};
}
export async function loadUnitCosts(month){
 const {supabase}=await requireActor({permission:'costs.manage'});
 if(!validMonth(month))return {error:'El mes no es válido.'};
 const {data,error}=await supabase.rpc('commercial_dashboard_unit_costs',{p_month:`${month}-01`});
 return error?{error:'No pudimos cargar el desglose de costos.'}:{data};
}
export async function loadDispatchChart(frequency){
 const {supabase}=await requireActor({permission:'costs.manage'});
 if(!['week','month'].includes(frequency))return {error:'El período no es válido.'};
 const {data,error}=await supabase.rpc(frequency==='week'?'commercial_dashboard_weekly_all_dispatches':'commercial_dashboard_monthly_all_dispatches');
 return error?{error:'No pudimos cargar el histórico de despachos.'}:{data};
}
