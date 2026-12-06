"use client";
import {useId,useState} from 'react';
import SectionCards from './SectionCards';

export default function DashboardSectionCards({items}){
 const [open,setOpen]=useState(false),id=useId();
 const retail=items.filter(item=>item.group==='retail');
 return <SectionCards items={items.filter(item=>item.group!=='retail')}>
  {retail.length>0&&<li className="dashboard-retail-group">
   <button type="button" className="panel-section-card dashboard-retail-toggle" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(previous=>!previous)}>
    <span className="panel-section-card-label">Ventas Particulares</span>
    <svg className="dashboard-retail-chevron" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
   </button>
   <div id={id} className={`dashboard-retail-content${open?' is-open':''}`} aria-hidden={!open} inert={!open?true:undefined}><div className="dashboard-retail-inner"><SectionCards items={retail} label="Ventas particulares"/></div></div>
  </li>}
 </SectionCards>;
}