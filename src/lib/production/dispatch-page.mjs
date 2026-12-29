import {withDispatchWeightChanges} from './dispatch-weight-changes.mjs';
// Carga una sola fecha completa; las fechas vecinas se consultan sin traer sus filas.
export async function loadDispatchPage(supabase,date=null,{admin=false,collections=false}={}){
 let preparation=null;
 if(admin){
  const result=await supabase.rpc('dispatch_order_preparation_page',{p_date:date});
  if(result.error)return {error:result.error};
  preparation=result.data;date=preparation.date;
 }
 const visible=query=>collections?query.eq('delivered',true):query;
 if(!date){
  const latest=await visible(supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null)).order('dispatch_date',{ascending:false}).limit(1);
  if(latest.error)return {error:latest.error};
  date=latest.data[0]?.dispatch_date??null;
 }
 if(!date)return {data:{date:null,previous:null,next:null,rows:[]}};
 const [previous,next,pendingCollections]=await Promise.all([
  visible(supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null)).lt('dispatch_date',date).order('dispatch_date',{ascending:false}).limit(1),
  visible(supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null)).gt('dispatch_date',date).order('dispatch_date',{ascending:true}).limit(1),
  collections?supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null).eq('delivered',true).eq('collected',false).lt('dispatch_date',date).order('dispatch_date',{ascending:false}).limit(1):Promise.resolve({data:[]}),
 ]);
 if(previous.error||next.error||pendingCollections.error)return {error:previous.error??next.error??pendingCollections.error};
 const rows=[];
 for(let from=0;;from+=500){
  const result=await visible(supabase.from('dairy_dispatches').select('*').is('deleted_at',null)).eq('dispatch_date',date)
   .order('created_at',{ascending:false}).order('id').range(from,from+499);
  if(result.error)return {error:result.error};
  rows.push(...result.data);
  if(result.data.length<500)break;
 }
 const annotated=await withDispatchWeightChanges(supabase,rows);
 const prev=[previous.data[0]?.dispatch_date,preparation?.previous].filter(Boolean).sort().at(-1)??null;
 const following=[next.data[0]?.dispatch_date,preparation?.next].filter(Boolean).sort()[0]??null;
 return {data:{date,previous:prev,next:following,rows:[...annotated.rows,...(preparation?.rows??[])],...(collections?{pending_collection_date:pendingCollections.data[0]?.dispatch_date??null}:{}),...(annotated.error?{weight_history_unavailable:true}:{})}};
}
