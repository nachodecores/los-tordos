export function portioningData(form) {
 const date=String(form.get('portioning_date')??'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith('0000')||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date) throw new Error('Ingresá una fecha válida.');
 const cheese_type=String(form.get('cheese_type')??'');
 if(!['provolone','parmesan'].includes(cheese_type)) throw new Error('Elegí el queso que se fraccionó.');
 const data={portioning_date:date,cheese_type};
 for(const key of ['whole_count']){
  const value=String(form.get(key)??'').trim();
  if(!/^\d{1,10}$/.test(value)||Number(value)<1||Number(value)>2147483647) throw new Error('Ingresá cantidades enteras mayores a cero.');
  data[key]=Number(value);
 }
 for(const key of ['input_kg']){
  const value=String(form.get(key)??'').trim().replace(',','.');
  if(!/^\d{1,9}(\.\d{1,3})?$/.test(value)||Number(value)<=0) throw new Error('Ingresá kilos mayores a cero, con hasta tres decimales.');
  data[key]=value;
 }
 data.outputs=[];
 let totalGrams=0;
 for(const presentation of ['fetas','pedazo']){
  const count=String(form.get(`${presentation}_count`)??'').trim();
  const kg=String(form.get(`${presentation}_kg`)??'').trim().replace(',','.');
  if(!count&&!kg)continue;
  if(!/^\d{1,10}$/.test(count)||Number(count)<1||Number(count)>2147483647)throw new Error(`Ingresá la cantidad de paquetes de ${presentation}.`);
  if(!/^\d{1,9}(\.\d{1,3})?$/.test(kg)||Number(kg)<=0)throw new Error(`Ingresá los kilos de ${presentation}, con hasta tres decimales.`);
  data.outputs.push({presentation,package_count:Number(count),output_kg:kg});
  totalGrams+=Math.round(Number(kg)*1000);
 }
 if(!data.outputs.length)throw new Error('Registrá al menos una presentación obtenida.');
 if(totalGrams>Math.round(Number(data.input_kg)*1000)) throw new Error('La suma de kilos envasados no puede superar los kilos utilizados.');
 return data;
}
