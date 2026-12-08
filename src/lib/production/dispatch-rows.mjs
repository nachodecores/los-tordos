// Una fila guardada conserva la misma identidad que tenia al abrir el formulario.
export function dispatchRows(records,localRows,drafts,removed=[]){
 const rows=new Map();
 for(const record of [...records,...localRows]){
  if(!removed.includes(record.id))rows.set(record.request_key??record.id,{key:record.request_key??record.id,initial:record});
 }
 for(const key of drafts)if(!rows.has(key))rows.set(key,{key});
 return [...rows.values()].sort((a,b)=>{
  const first=a.initial?.provolone_kg,second=b.initial?.provolone_kg;
  const firstMissing=first==null||first==='',secondMissing=second==null||second==='';
  if(firstMissing!==secondMissing)return firstMissing?1:-1;
  return firstMissing?0:Number(second)-Number(first);
 });
}
