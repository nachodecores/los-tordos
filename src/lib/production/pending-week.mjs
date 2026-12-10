// El despacho completo se identifica por su fecha, igual que las planillas.
export async function loadPendingWeek(supabase){
 const empty={provolone:0,parmesan:0};
 const latest=await supabase.from('dairy_dispatches').select('dispatch_date').is('deleted_at',null).order('dispatch_date',{ascending:false}).limit(1);
 if(latest.error)return {error:latest.error};
 const date=latest.data[0]?.dispatch_date;
 if(!date)return {data:empty};
 const totals={...empty};let complete=true;
 for(let from=0;;from+=500){
  const {data,error}=await supabase.from('dairy_dispatches').select('id,provolone_count,parmesan_count,delivered')
   .is('deleted_at',null).eq('dispatch_date',date).order('id').range(from,from+499);
  if(error)return {error};
  for(const row of data){totals.provolone+=Number(row.provolone_count);totals.parmesan+=Number(row.parmesan_count);if(!row.delivered)complete=false;}
  if(data.length<500)return {data:complete?empty:totals};
 }
}