export async function withDispatchWeightChanges(supabase,rows) {
 const changes=new Map();
 for(let from=0;from<rows.length;from+=500){
  const {data,error}=await supabase.rpc('dispatch_weight_changes',{p_ids:rows.slice(from,from+500).map(row=>row.id)});
  if(error)return {rows,error};
  for(const change of data??[]){
   const fields=changes.get(change.dispatch_id)??{};
   fields[change.product]={modified_by:change.modified_by,modified_at:change.modified_at};
   changes.set(change.dispatch_id,fields);
  }
 }
 return {rows:rows.map(row=>changes.has(row.id)?{...row,weight_changes:changes.get(row.id)}:row)};
}
