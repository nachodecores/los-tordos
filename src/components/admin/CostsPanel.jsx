"use client";
import {useId,useState} from 'react';
import Link from 'next/link';
import {costMargin} from '@/lib/admin/costs.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import IndicatorValue from './IndicatorValue';
import PanelIcon from './PanelIcon';
import LinkLoading from './LinkLoading';
import CostTreemap from "./CostTreemap";
export default function CostsPanel({initial,error:loadError,income=null,incomePartial=false}){
 const [open,setOpen]=useState(false),detailId=useId();
 const data=initial;
 const margin=costMargin(income,data?.total);
 const marginText=margin===null?null:`${margin.startsWith('-')?'−':''}${formatDecimal(margin.replace('-',''),0)}`;
 return <section id="costos" className="customer-ranking sales-editorial monthly-costs" aria-label="Costos mensuales">

  {loadError?<div className="cost-load-error"><h3>Costos</h3><p role="alert" className="access-error">{loadError}</p></div>:data&&<>
   <div className="cost-total-row"><button type="button" className="sales-ledger-toggle" aria-label="Costo total del mes. Desplegar detalle" aria-expanded={open} aria-controls={detailId} onClick={()=>setOpen(value=>!value)}><span className="sales-inline-title">Costos</span><span className="sales-ledger-reading"><IndicatorValue value={formatDecimal(data.total,0)} unit="UYU" prefix/><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></button></div>
   <div id={detailId} aria-hidden={!open} inert={!open} className={`sales-kg-chart${open?' is-open':''}`}><div className="sales-kg-chart-inner">
    <CostTreemap rows={data.rows}/>
    <Link href={`/admin/costs?${new URLSearchParams({month:data.month.slice(0,7)})}`} className="cost-review-link">Revisar costos del mes<PanelIcon name="arrow"/><LinkLoading/></Link>
   </div></div>
  </>}
  <div className={`cost-margin-row sales-ledger-line${margin?.startsWith('-')?' is-negative':''}`} aria-label="Margen: ventas menos costos" title="Ventas menos costos, calculado con los importes sin redondear">
   <span className="sales-inline-title">Margen</span><span className="sales-ledger-reading"><IndicatorValue value={marginText} unit="UYU" prefix fallback="Sin datos" partial={incomePartial||Boolean(data?.missing_count)}/></span>
  </div>
 </section>;
}
