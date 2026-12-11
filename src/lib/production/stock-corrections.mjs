import {formatDate} from '../commercial/format.mjs';
export function stockCorrectionNote(corrections=[]){
 return corrections.map(change=>{
  const quantities=[['provolone','Provo'],['parmesan','Parme']].flatMap(([key,label])=>{
   const before=BigInt(change[`old_${key}`]),after=BigInt(change[`new_${key}`]),delta=after-before;
   return delta===0n?[]:[`${label}: ${before} → ${after} (${delta>0n?'+':''}${delta})`];
  });
  return `Editado por ${change.actor_name||'Usuario no registrado'} · ${formatDate(change.changed_at)}${change.destination?` · ${change.destination}`:''}: ${quantities.join('; ')||'sin cambio de cantidades'}.`;
 }).join('\n');
}
