const base='https://direcciones.ide.uy/api/v1/geocode/';
const ignored=new Set(['avenida','av','avda','bulevar','bvar','boulevard','calle','general','gral','doctor','dr','de','del','la','el','los','las']);
function words(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[];}
export function addressQuery(value){
 if(typeof value!=='string'||value.trim().length<5||value.length>500)throw new Error('Ingresá calle y número de puerta.');
 const first=value.split(/[,\n]/)[0].trim().replace(/(\d)\s+(?:apto\.?|apartamento|piso|unidad|oficina|interior)\b.*$/i,'$1').replace(/\s+montevideo(?:\s+uruguay)?$/i,'').trim();
 const match=first.match(/^(.+?)\s+(\d{1,6})(?:\s*([a-z]))?$/i);
 if(!match||!words(match[1]).some(word=>!ignored.has(word)))throw new Error('Ingresá calle y número de puerta; dejá apartamento y otras indicaciones en Observaciones.');
 return {street:match[1],door:Number(match[2]),letter:(match[3]||'').toUpperCase()};
}
export async function findAddress(value,{fetchImpl=fetch}={}){
 const query=addressQuery(value),signal=AbortSignal.timeout(12000);
 async function request(path,params){
  const response=await fetchImpl(base+path+'?'+new URLSearchParams(params),{signal,cache:'no-store',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('El buscador de direcciones no está disponible. Intentá más tarde.');
  const raw=await response.text();
  if(raw.length>250000)throw new Error('La respuesta del buscador no es válida.');
  const data=JSON.parse(raw);if(!Array.isArray(data))throw new Error('La respuesta del buscador no es válida.');
  return data;
 }
 const candidates=await request('direcUnica',{q:query.street+' Montevideo',limit:'20'});
 const tokens=words(query.street).filter(word=>!ignored.has(word));
 const streets=[...new Set(candidates.filter(item=>{
  const streetWords=new Set(words(item.nomVia));
  return String(item.departamento).toUpperCase()==='MONTEVIDEO'&&tokens.every(token=>streetWords.has(token))&&Number.isSafeInteger(item.idCalle)&&item.idCalle>0;
 }).map(item=>item.idCalle))].slice(0,3);
 const results=[];
 for(const id of streets){
  const addresses=await request('find',{type:'calle',idcalle:String(id),portal:String(query.door),...(query.letter?{letra:query.letter}:{})});
  for(const item of addresses){
   const lat=item.lat,lon=item.lng;
   if(String(item.departamento).toUpperCase()!=='MONTEVIDEO'||typeof lat!=='number'||typeof lon!=='number'||!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -85||lat > 85||lon < -180||lon > 180||Number(item.portalNumber)!==query.door||String(item.type).toUpperCase()!=='CALLEYPORTAL')continue;
   const streetWords=new Set(words(item.nomVia));
   if(!tokens.every(token=>streetWords.has(token))||(query.letter&&String(item.letra||'').toUpperCase()!==query.letter))continue;
   const point=[Number(lon.toFixed(6)),Number(lat.toFixed(6))];
   if(results.some(result=>result.point[0]===point[0]&&result.point[1]===point[1]))continue;
   const approximate=item.state!==1||Boolean(item.stateMsg?.trim());
   results.push({label:String(item.address||'Dirección encontrada').slice(0,500)+', Montevideo',point,approximate});
  }
 }
 return results.slice(0,5);
}
