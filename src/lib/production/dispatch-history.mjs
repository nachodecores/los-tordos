export function historyCursor(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith("0000")||!Number.isFinite(Date.parse(value)))return null;
 return new Date(value).toISOString().slice(0,10)===value?value:null;
}
// Pagina por fechas completas: nunca corta una tabla entre dos paginas.
export async function loadDispatchHistory(supabase,before=null){
 let probe=supabase.from("dairy_dispatches").select("dispatch_date").is("deleted_at",null).order("dispatch_date",{ascending:false}).range(0,24);
 if(before)probe=probe.lt("dispatch_date",before);
 const {data:dates,error}=await probe;
 if(error)return {error};
 if(!dates.length)return {data:[],nextBefore:null};
 const oldest=dates.at(-1).dispatch_date;
 const rows=[];
 for(let from=0;;from+=500){
  let query=supabase.from("dairy_dispatches").select("*").is("deleted_at",null).gte("dispatch_date",oldest).order("dispatch_date",{ascending:false}).order("created_at",{ascending:false}).order("id").range(from,from+499);
  if(before)query=query.lt("dispatch_date",before);
  const {data,error}=await query;
  if(error)return {error};
  rows.push(...data);
  if(data.length<500)break;
 }
 const {data:older,error:olderError}=await supabase.from("dairy_dispatches").select("id").is("deleted_at",null).lt("dispatch_date",oldest).limit(1);
 return olderError?{error:olderError}:{data:rows,nextBefore:older.length?oldest:null};
}
