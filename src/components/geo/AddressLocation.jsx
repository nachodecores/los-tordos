'use client';
import {useRef,useState} from 'react';
import InteractiveMap from './InteractiveMap';
import {coverageLabels,pointCoverage} from '@/lib/geo/geometry.mjs';
import {searchCustomerAddress} from '@/app/admin/customers/geocoding-actions';

export default function AddressLocation({address,point,onChange,coverage,disabled=false}){
 const request=useRef(0);
 const [search,setSearch]=useState({query:'',results:[],loading:false,error:''});
 const [selection,setSelection]=useState(null);
 const current=selection?.query===address?selection:null;
 const results=search.query===address?search.results:[];
 const loading=search.query===address&&search.loading;
 const error=search.query===address?search.error:'';
 const displayed=current?.point||point;
 const status=pointCoverage(point,coverage?.boundary,coverage?.active);
 async function lookup(){
  const token=++request.current,query=address;
  setSearch({query,results:[],loading:true,error:''});
  try{
   const result=await searchCustomerAddress(query);
   if(token===request.current)setSearch({query,results:result.results||[],loading:false,error:result.error||(!result.results?.length?'No encontramos una dirección precisa. Revisá calle y puerta, o ajustá el punto en el mapa.':'')});
  }catch{if(token===request.current)setSearch({query,results:[],loading:false,error:'No pudimos buscar la dirección. Intentá nuevamente.'});}
 }
 function choose(candidate){setSelection({...candidate,query:address});onChange(null);}
 return <fieldset className="geo-fieldset" disabled={disabled}><legend>Ubicación de entrega</legend>
  <p>Escribí calle y puerta arriba y buscá la dirección en Montevideo. Apartamento y otras indicaciones van en Observaciones.</p>
  <button type="button" className="geo-secondary" onClick={lookup} disabled={loading||disabled}>{loading?'Buscando…':'Buscar dirección'}</button>
  <p className="panel-muted">Búsqueda: <a href="https://direcciones.ide.uy/" target="_blank" rel="noopener noreferrer">IDE Uruguay</a>. Se consulta solo la dirección, sin nombre ni teléfono.</p>
  {error&&<p role="alert">{error}</p>}
  {!!results.length&&<ul className="geo-address-results" aria-label="Direcciones encontradas">{results.map((result,index)=><li key={index}><button type="button" className="geo-secondary" onClick={()=>choose(result)}>{result.label}{result.approximate?' · Aproximada: revisar':''}</button></li>)}</ul>}
  {current&&<p role="status">{current.label}{current.approximate?' · Ubicación aproximada: revisá el punto antes de confirmar.':''}</p>}
  <InteractiveMap point={displayed} boundary={coverage?.boundary||[]} onSelect={newPoint=>choose({point:newPoint,label:'Punto ajustado en el mapa',approximate:false})} selecting={!disabled}/>
  {current&&!point&&<button type="button" className="geo-secondary" onClick={()=>onChange(current.point)}>Confirmar esta ubicación</button>}
  {point&&<button type="button" className="geo-secondary" onClick={()=>{onChange(null);setSelection(null);}}>Quitar ubicación</button>}
  <p role="status">{point?coverageLabels[status]+' · Ubicación lista para guardar':'Ubicación pendiente de confirmar'}</p>
  <p className="panel-muted">La ubicación se guarda al pulsar Guardar cliente o Crear cliente.</p>
 </fieldset>;
}
