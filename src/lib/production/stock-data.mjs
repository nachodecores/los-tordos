// Usa el cliente autenticado del servidor. El motivo del libro queda como antecedente;
// el comentario visible de una elaboración se lee de su registro, donde admite null.
import {nextProductionDate} from './defaults.mjs';
export async function loadDairyStockData(supabase,before=null,includeHistory=true){
 const today=nextProductionDate(null),brine={provolone:'0',parmesan:'0'};
 const previousDate=new Date(`${today}T12:00:00Z`);previousDate.setUTCDate(previousDate.getUTCDate()-1);
 const yesterday=previousDate.toISOString().slice(0,10);
 const brineDates=Array.from({length:6},(_,index)=>{
  const date=new Date(`${today}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-index);
  return date.toISOString().slice(0,10);
 });
 const recentBatches=()=>supabase.from('production_batches').select('id,elaboration_date,provolone_count,parmesan_count').in('elaboration_date',brineDates).is('deleted_at',null);
 const [result,preloadedBrine]=includeHistory?[await supabase.rpc('get_dairy_stock',{p_before:before}),null]:await Promise.all([
  supabase.rpc('get_dairy_stock_snapshot',{p_before:null,p_history:false}),recentBatches(),
 ]);
 if(result.error||!result.data)return result;
 const ids=[...new Set(result.data.movements.filter(row=>row.source_type==='production'&&row.leg!=='reversal').map(row=>row.source_id))];
 const comments=new Map();
 if(ids.length){
  const {data,error}=await supabase.from('production_batches').select('id,comment').in('id',ids);
  if(error)return {data:null,error};
  for(const row of data)comments.set(row.id,row.comment);
 }
 if(result.data.opening&&today>=result.data.opening.date){
  const {data,error}=preloadedBrine??await recentBatches();
  if(error)return {data:null,error};
  for(const row of data){
   if(row.elaboration_date<result.data.opening.date)continue;
   if(row.elaboration_date===result.data.opening.date&&!result.data.cutoff.some(item=>item.source_type==='production'&&item.source_id===row.id&&item.after_count===true))continue;
   if(row.elaboration_date>=yesterday)brine.provolone=String(BigInt(brine.provolone)+BigInt(row.provolone_count));
   brine.parmesan=String(BigInt(brine.parmesan)+BigInt(row.parmesan_count));
  }
 }
 return {error:null,data:{...result.data,brine,movements:result.data.movements.map(row=>({...row,comment:row.source_type==='production'&&row.leg!=='reversal'?comments.get(row.source_id)??null:row.reason}))}};
}
