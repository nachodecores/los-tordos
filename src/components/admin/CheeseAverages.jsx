import {formatDecimal} from '@/lib/commercial/format.mjs';

export default function CheeseAverages({data,kind='price',error=false}){
 const costs=kind==='cost',partial=costs?data?.partial:Number(data?.pending_lines)>0;
 return <div className="cheese-averages">
  <h3>{costs?'Costo estimado por kg':'Precio promedio de venta por kg'}</h3>
  {error?<p className="panel-muted">{costs?'Falta habilitar el cálculo de costo por kg en la base de datos.':'No pudimos cargar los precios promedio.'}</p>:<>
   <dl>{[['provolone','Provo'],['parmesan','Parme'],['average','Promedio']].map(([key,label])=>{
    const value=data?.[`${key}_${kind}`];
    return <div key={key}><dt>{label}</dt><dd>{value==null?'Sin datos':`$ ${formatDecimal(value,0)}`}{value!=null&&partial?' *':''}</dd></div>;
   })}</dl>
   {costs&&<p className="panel-muted">Sobre kg estimados de elaboración del mes. Compras de queso a terceros excluidas.</p>}
   {partial&&<p className="panel-muted">* Cálculo parcial: faltan {costs?'costos o pesos de referencia':'pesos o precios de venta'}.</p>}
  </>}
 </div>;
}
