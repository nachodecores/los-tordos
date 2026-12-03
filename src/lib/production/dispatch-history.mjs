// Compartida con el panel para validar fechas ISO, independientemente de la paginacion.
export function historyCursor(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith("0000")||!Number.isFinite(Date.parse(value)))return null;
 return new Date(value).toISOString().slice(0,10)===value?value:null;
}
// Consulta por bloques para no truncar el historico con el limite de Supabase.
// La pantalla recibe todos los registros y agrupa cada fecha en su propia tabla.
export async function loadDispatchHistory(supabase){
 const rows=[];
 for(let from=0;;from+=500){
  const {data,error}=await supabase.from('dairy_dispatches').select('*').is('deleted_at',null)
   .order('dispatch_date',{ascending:false}).order('created_at',{ascending:false}).order('id')
   .range(from,from+499);
  if(error)return {error};
  rows.push(...data);
  if(data.length<500)return {data:rows};
 }
}
