import {withDispatchWeightChanges} from './dispatch-weight-changes.mjs';
// Carga una sola fecha completa; las fechas vecinas se consultan sin traer sus filas.
export async function loadDispatchPage(supabase,date=null){
 if(!date){
  const latest=await supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null).order('dispatch_date',{ascending:false}).limit(1);
  if(latest.error)return {error:latest.error};
  date=latest.data[0]?.dispatch_date??null;
 }
 if(!date)return {data:{date:null,previous:null,next:null,rows:[]}};
 const [previous,next]=await Promise.all([
  supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null).lt('dispatch_date',date).order('dispatch_date',{ascending:false}).limit(1),
  supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null).gt('dispatch_date',date).order('dispatch_date',{ascending:true}).limit(1),
 ]);
 if(previous.error||next.error)return {error:previous.error??next.error};
 const rows=[];
 for(let from=0;;from+=500){
  const result=await supabase.from('dairy_dispatches').select('*').is('deleted_at',null).eq('dispatch_date',date)
   .order('created_at',{ascending:false}).order('id').range(from,from+499);
  if(result.error)return {error:result.error};
  rows.push(...result.data);
  if(result.data.length<500)break;
 }
 const annotated=await withDispatchWeightChanges(supabase,rows);
 return {data:{date,previous:previous.data[0]?.dispatch_date??null,next:next.data[0]?.dispatch_date??null,rows:annotated.rows,...(annotated.error?{weight_history_unavailable:true}:{})}};
}
