// Calculo decimal exacto: gramos enteros y precio en centesimos por kg.
export function packagePrice(grams, pricePerKg) {
  const weight=String(grams??''),price=String(pricePerKg??'').replace(',','.');
  if(!/^[0-9]+$/.test(weight)||!/^\d{1,10}(\.\d{1,2})?$/.test(price))return null;
  const [whole,fraction='']=price.split('.');
  const cents=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
  if(BigInt(weight)<=0n||cents<=0n)return null;
  const result=(BigInt(weight)*cents+500n)/1000n;
  return `${result/100n}.${String(result%100n).padStart(2,'0')}`;
}
export function kilogramsToGrams(value){
  const raw=String(value??'').trim().replace(',','.');
  if(!raw)return null;
  if(!/^\d{1,7}(\.\d{1,3})?$/.test(raw))throw new Error('Ingresá el peso en kg, con hasta tres decimales.');
  const [whole,fraction='']=raw.split('.');
  const grams=Number(whole)*1000+Number(fraction.padEnd(3,'0'));
  if(grams<1||grams>2147483647)throw new Error('El peso está fuera del rango permitido.');
  return grams;
}
