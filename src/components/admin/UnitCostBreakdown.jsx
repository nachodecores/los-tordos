import {formatDecimal} from '@/lib/commercial/format.mjs';
export default function UnitCostBreakdown({data,error=false}){
 if(error)return <p role="alert" className="access-error">No pudimos cargar la composición del costo por kg.</p>;
 if(!data?.components)return null;
 const value=amount=>amount==null?'—':`$ ${formatDecimal(amount,0)}`;
 return <section className="unit-cost-breakdown" aria-label="Composición del costo por kg">
  <h3>Composición del costo por kg</h3>
  <p className="unit-cost-production-basis">Base del mes: <strong>{data.estimated_production_kg==null?'kg no disponibles':`${formatDecimal(data.estimated_production_kg,2)} kg estimados de queso elaborado`}</strong>.</p>
  <p className="panel-muted">Hormas elaboradas en el mes × peso promedio histórico de despacho. Compras de queso a terceros excluidas del costo por kg.</p>
  <div className="unit-cost-table-wrap"><table>
   <caption className="commerce-visually-hidden">Pesos uruguayos por kg estimado de elaboración del mes seleccionado</caption>
   <thead><tr><th scope="col">Concepto</th><th scope="col">Provo</th><th scope="col">Parme</th><th scope="col">Promedio</th></tr></thead>
   <tbody>{data.components.map(row=><tr key={row.key}><th scope="row">{row.label}</th>{['provolone','parmesan','average'].map(key=><td key={key}>{value(row[`${key}_cost`])}</td>)}</tr>)}</tbody>
   <tfoot><tr><th scope="row">Total / kg</th>{['provolone','parmesan','average'].map(key=><td key={key}>{value(data[`${key}_cost`])}</td>)}</tr></tfoot>
  </table></div>
  {data.partial&&<p className="panel-muted">Cálculo parcial: faltan costos o pesos de referencia.</p>}
 </section>;
}
