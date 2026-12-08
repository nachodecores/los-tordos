export function currentWeek(today){
 const start=new Date(`${today}T12:00:00Z`);
 start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 const end=new Date(start);end.setUTCDate(end.getUTCDate()+7);
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}
export async function loadPendingWeek(supabase,today){
 const {start,end}=currentWeek(today);
 const totals={provolone:0,parmesan:0};
 for(let from=0;;from+=500){
  const {data,error}=await supabase.from('dairy_dispatches').select('id,provolone_count,parmesan_count')
   .is('deleted_at',null).eq('delivered',false).gte('dispatch_date',start).lt('dispatch_date',end)
   .order('id').range(from,from+499);
  if(error)return {error};
  for(const row of data){totals.provolone+=Number(row.provolone_count);totals.parmesan+=Number(row.parmesan_count);}
  if(data.length<500)return {data:totals};
 }
}
