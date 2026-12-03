"use client";
import {useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {shiftMonth} from '@/lib/admin/dashboard.mjs';
export default function IncomeMonthSelector({month}){
 const router=useRouter(),[pending,startTransition]=useTransition();
 function change(value){if(!value||!/^\d{4}-\d{2}$/.test(value))return;const query=new URLSearchParams({month:value});startTransition(()=>router.replace(`/admin?${query}`,{scroll:false}));}
 const previous=shiftMonth(month,-1),next=shiftMonth(month,1);
 return <div className="income-month-selector" aria-label="Mes de clientes y facturación" aria-busy={pending}>
  <button type="button" aria-label="Mes anterior" disabled={pending||!previous} onClick={()=>change(previous)}>‹</button>
  <label><span className="commerce-visually-hidden">Mes de clientes y facturación</span><input type="month" required value={month} disabled={pending} onChange={event=>change(event.target.value)} onClick={event=>{try{event.currentTarget.showPicker?.();}catch{/* Selector nativo disponible. */}}}/></label>
  <button type="button" aria-label="Mes siguiente" disabled={pending||!next} onClick={()=>change(next)}>›</button>
 </div>;
}
