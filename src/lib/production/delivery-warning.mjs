export function deliveryWeightWarning(row){
 const missing=[['provolone','Provolone'],['parmesan','Parmesano'],['portion','Fraccionado']]
  .filter(([key])=>Number(row[`${key}_count`]??0)>0&&String(row[`${key}_kg`]??'').trim()==='')
  .map(([,label])=>label);
 return missing.length?`Faltan los kg de: ${missing.join(', ')}. La entrega quedará registrada con pesos pendientes y los informes pueden quedar incompletos. ¿Confirmás marcar como entregado igualmente?`:null;
}
