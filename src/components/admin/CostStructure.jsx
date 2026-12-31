import {costStructure} from '@/lib/admin/costs.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
const labels={fixed:'Fijos',variable:'Variables',unclassified:'Sin clasificar'};
export default function CostStructure({rows}){
 const data=costStructure(rows);
 return <details className="cost-structure">
  <summary>Fijos y variables<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></summary>
  <dl>{data.groups.map(group=><div key={group.key}>
   <dt>{labels[group.key]}<small>{group.items.join(' · ')}</small></dt>
   <dd><strong>$ {formatDecimal(group.amount,0)}{group.partial?' *':''}</strong><small>{group.percentage===null?'—':`${formatDecimal(group.percentage,1)} %`}</small></dd>
  </div>)}</dl>
  {data.partial&&<p>* Desglose parcial: hay importes o consumos pendientes. Los porcentajes usan los importes disponibles.</p>}
  <p>El flete se considera fijo. Energía e insumos se consideran variables; mantenimiento y otros gastos, fijos. Los consumos incluidos en Otros gastos se separan como variables.</p>
 </details>;
}
