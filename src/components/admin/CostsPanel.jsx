"use client";
import {useEffect,useId,useState} from 'react';
import dynamic from 'next/dynamic';
import {loadUnitCosts} from '@/app/admin/results/actions';
import Link from 'next/link';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import IndicatorValue from './IndicatorValue';
import PanelIcon from './PanelIcon';
import LinkLoading from './LinkLoading';
import CostStructure from './CostStructure';
const CostBars=dynamic(()=>import('./CostBars'));
const UnitCostBreakdown=dynamic(()=>import('./UnitCostBreakdown'));
export default function CostsPanel({initial,error:loadError}){
 const [open,setOpen]=useState(false),detailId=useId();
 const data=initial;
 const [requested,setRequested]=useState(false),[detail,setDetail]=useState(null),[attempt,setAttempt]=useState(0);
 const month=data?.month?.slice(0,7);
 useEffect(()=>{
  if(!requested||!month)return;
  let active=true;
  loadUnitCosts(month).then(result=>{if(active)setDetail(result);}).catch(()=>{if(active)setDetail({error:'No pudimos cargar el desglose de costos.'});});
  return()=>{active=false;};
 },[requested,month,attempt]);
 return <section id="costos" className="customer-ranking sales-editorial monthly-costs" aria-label="Costos mensuales">

  {loadError?<div className="cost-load-error"><h3>Costos</h3><p role="alert" className="access-error">{loadError}</p></div>:data&&<>
   <div className="cost-total-row"><button type="button" className="sales-ledger-toggle" aria-label="Costo total del mes. Desplegar detalle" aria-expanded={open} aria-controls={detailId} onClick={()=>{setOpen(value=>!value);setRequested(true);}}><span className="sales-inline-title">Costos</span><span className="sales-ledger-reading"><IndicatorValue value={formatDecimal(data.total,0)} unit="UYU" prefix/><svg className="sales-ledger-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/></svg></span></button></div>
   <div id={detailId} aria-hidden={!open} inert={!open} className={`sales-kg-chart${open?' is-open':''}`}><div className="sales-kg-chart-inner">
    {requested&&<><CostStructure rows={data.rows}/><CostBars rows={data.rows}/>
    <Link href={`/admin/costs?${new URLSearchParams({month:data.month.slice(0,7)})}`} className="cost-review-link">Revisar costos del mes<PanelIcon name="arrow"/><LinkLoading/></Link>
    {!detail?<p role="status">Cargando desglose…</p>:detail.error?<p role="alert">{detail.error} <button type="button" onClick={()=>{setDetail(null);setAttempt(value=>value+1);}}>Reintentar</button></p>:<UnitCostBreakdown data={detail.data}/>}
    </>}
   </div></div>
  </>}
 </section>;
}
