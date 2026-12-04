"use client";
import {useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {shiftMonth} from '@/lib/admin/dashboard.mjs';
export default function IncomeMonthSelector({month}){
 const router=useRouter(),[pending,startTransition]=useTransition();
 function change(value){if(!value||!/^\d{4}-\d{2}$/.test(value))return;const query=new URLSearchParams({month:value});startTransition(()=>router.replace(`/admin/dashboard?${query}`,{scroll:false}));}
 const previous=shiftMonth(month,-1),next=shiftMonth(month,1);
 const monthLabel=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`));
 return <div className="income-month-selector" aria-label="Mes de clientes y facturación" aria-busy={pending}>
  <button type="button" aria-label="Mes anterior" disabled={pending||!previous} onClick={()=>change(previous)}>‹</button>
  <span className="income-month-label" aria-live="polite">{monthLabel}</span>
  <button type="button" aria-label="Mes siguiente" disabled={pending||!next} onClick={()=>change(next)}>›</button>
 </div>;
}
