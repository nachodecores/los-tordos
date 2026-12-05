// Usa el cliente autenticado del servidor. El motivo del libro queda como antecedente;
// el comentario visible de una elaboración se lee de su registro, donde admite null.
export async function loadDairyStockData(supabase,before=null){
 const result=await supabase.rpc('get_dairy_stock',{p_before:before});
 if(result.error||!result.data)return result;
 const ids=[...new Set(result.data.movements.filter(row=>row.source_type==='production'&&row.leg!=='reversal').map(row=>row.source_id))];
 const comments=new Map();
 if(ids.length){
  const {data,error}=await supabase.from('production_batches').select('id,comment').in('id',ids);
  if(error)return {data:null,error};
  for(const row of data)comments.set(row.id,row.comment);
 }
 return {error:null,data:{...result.data,movements:result.data.movements.map(row=>({...row,comment:row.source_type==='production'&&row.leg!=='reversal'?comments.get(row.source_id)??null:row.reason}))}};
}
