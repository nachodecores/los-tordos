"use client";
import {useState} from 'react';
import {formatMoney} from '@/lib/commercial/format.mjs';
import CommissionHistoryModal from '@/components/stock/CommissionHistoryModal';
export default function SellerCommissionBalance({sellerId,statement}){
 const [open,setOpen]=useState(false);
 return <section className="seller-dashboard-block"><h2 className="seller-stock-title">Comisiones por recibir</h2>
  {statement?<strong className="seller-commission-balance">{formatMoney(statement.balance)}</strong>:<p>Saldo no disponible.</p>}
  {Number(statement?.missing_rates)>0&&<p role="status">Saldo parcial: hay ventas cobradas sin comisión configurada.</p>}
  <button type="button" onClick={()=>setOpen(true)}>Ver historial</button>
  {open&&<CommissionHistoryModal sellerId={sellerId} initialStatement={statement} onClose={()=>setOpen(false)}/>}
 </section>;
}
