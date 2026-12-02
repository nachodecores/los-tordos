'use server';
import {LEGACY_DELIVERIES_ENABLED} from "@/lib/admin/features.mjs";
import {requireActor} from '@/lib/auth/access';
import {addressQuery,findAddress} from '@/lib/geo/geocoding.mjs';

// Limite defensivo local por proceso; no es una cuota global distribuida.
const lastLookup=new Map();
export async function searchCustomerAddress(address){
 if(!LEGACY_DELIVERIES_ENABLED)return {error:"El circuito anterior de mapas y reparto fue retirado."};
 const {profile}=await requireActor({permission:'customers.manage'});
 try{addressQuery(address);}catch(error){return {error:error.message};}
 const now=Date.now();
 if(now-(lastLookup.get(profile.id)||0)<1500)return {error:'Esperá un momento antes de volver a buscar.'};
 for(const [id,time] of lastLookup)if(now-time>60000)lastLookup.delete(id);
 lastLookup.set(profile.id,now);
 try{return {results:await findAddress(address)};}
 catch{return {error:'No pudimos consultar el buscador de direcciones. Intentá nuevamente o ubicá el punto visualmente en el mapa.'};}
}
