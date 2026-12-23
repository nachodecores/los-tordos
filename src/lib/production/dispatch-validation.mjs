import { uuid } from "../commercial/validation.mjs";
export const DESTINATIONS = Object.freeze({ customer: "Cliente", melting: "Fundición", consumption: "Consumo", discard: "Descarte", portioning: "Fraccionamiento" });
// Descarte se conserva para leer/corregir antecedentes, pero ya no se ofrece en nuevas filas.
export function dispatchDestinationOptions(current){
 return Object.entries(DESTINATIONS).filter(([key])=>key!=='customer'&&(key!=='discard'||current==='discard'))
  .map(([key,label])=>[key,key==='discard'?`${label} (anterior)`:label]);
}
export function dispatchData(form,{allowEmpty=false}={}) {
 const date=String(form.get("dispatch_date")??"");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith("0000")||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error("Ingresá una fecha válida.");
 const destination=String(form.get("destination")??"");
 if(!Object.hasOwn(DESTINATIONS,destination))throw new Error("Elegí un destino.");
 const sale=destination==="customer";
 const data={dispatch_date:date,destination,customer_id:sale?uuid(form.get("customer_id"),true):null};
 for(const product of ["provolone","parmesan","portion"]){
  const raw=String(form.get(`${product}_count`)??"").trim();
  if(!/^\d{1,10}$/.test(raw)||Number(raw)>2147483647)throw new Error("Ingresá cantidades enteras desde cero.");
  const kg=String(form.get(`${product}_kg`)??"").trim().replace(",",".");
  if(kg&&(!/^\d{1,9}(\.\d{1,3})?$/.test(kg)||Number(kg)<=0))throw new Error("Ingresá kilos mayores a cero con hasta tres decimales, o dejalos pendientes.");
  if(Number(raw)===0&&kg)throw new Error("No cargues kilos sin hormas o paquetes.");
  data[`${product}_count`]=Number(raw);data[`${product}_kg`]=kg||null;
 }
 if(!allowEmpty&&!data.provolone_count&&!data.parmesan_count&&!data.portion_count)throw new Error("Ingresá al menos una horma o paquete.");
 if(destination==="portioning"&&data.portion_count)throw new Error("Fraccionamiento registra las hormas que se retiran, no los paquetes producidos.");
 return data;
}
