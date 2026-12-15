"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';

import SaleModal from './SaleModal';
import {formatMoney} from '@/lib/commercial/format.mjs';

export default function SellerDashboard({profile,stock,sales,total}){
 const router=useRouter();
 const [notice,setNotice]=useState('');
 const [selling,setSelling]=useState(false);
 return <section className="seller-dashboard" aria-label="Mi actividad de ventas">
  <section className="seller-dashboard-block"><h2>Mi inventario</h2>
   {stock.length?<ul className="seller-inventory">{stock.map(account=><li key={account.product_id}><span>{account.product_name}</span><strong>{account.balance}<small> un. disponibles</small></strong></li>)}</ul>:<p>Todavía no hay productos registrados.</p>}
   <Link href="/admin/stock">Ver movimientos de inventario</Link>
  </section>
  {notice&&<p role="status">{notice}</p>}
  <section className="seller-dashboard-block"><h2>Entregado pendiente de cobro</h2>
   <p className="seller-pending-total">{formatMoney(total)}</p>
   <p className="panel-muted">Pagos que Los Tordos todavía no confirmó de tus ventas entregadas.</p>
   {sales.length>0&&<details><summary>Ver {sales.length} {sales.length===1?'venta':'ventas'}</summary><ul className="seller-pending-sales">{sales.map(sale=><li key={sale.id}><strong>{sale.customer_name}</strong><span>#{sale.number} · {sale.product_name} · {sale.package_count} un.</span><span>{formatMoney(sale.total_amount)}</span></li>)}</ul></details>}
  </section>
  <button type="button" className="seller-register-floating" onClick={()=>{setNotice('');setSelling(true);}}>Registrar venta</button>
  {selling&&<SaleModal onClose={()=>setSelling(false)} onSaved={()=>{setSelling(false);setNotice('Venta registrada.');router.refresh();}}/>}
 </section>;
}
