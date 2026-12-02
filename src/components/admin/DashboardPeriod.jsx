"use client";
import {useState} from 'react';
import DateInput from '@/components/commercial/DateInput';
export default function DashboardPeriod({period,rankingMonth}){
 const [kind,setKind]=useState(period.kind);
 return <form method="get" action="/admin" className="dashboard-period">
  {rankingMonth&&<input type="hidden" name="ranking_month" value={rankingMonth}/>}
  <label>Período<select name="period" value={kind} onChange={event=>setKind(event.target.value)}><option value="history">Desde noviembre de 2026</option><option value="last12">Últimos 12 meses</option><option value="month">Este mes</option><option value="previous">Mes anterior</option><option value="custom">Elegir fechas</option></select></label>
  {kind==='custom'&&<><label>Desde<DateInput name="from" required defaultValue={period.start}/></label><label>Hasta<DateInput name="to" required defaultValue={period.end}/></label></>}
  <button type="submit">Aplicar</button>
 </form>;
}
