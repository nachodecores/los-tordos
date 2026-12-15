"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';

import SaleModal from './SaleModal';
import IndicatorValue from '@/components/admin/IndicatorValue';
import SellerCommissionBalance from './SellerCommissionBalance';
import {formatMoney,formatDateOnly} from '@/lib/commercial/format.mjs';

export default function SellerDashboard({stock,deliveredSales=[],initialSaleOptions,sellerId,commissionStatement}){
 const router=useRouter();
 const [notice,setNotice]=useState('');
 const [selling,setSelling]=useState(false);
 return <section className="seller-dashboard" aria-label="Mi actividad de ventas">
  <section className="seller-dashboard-block seller-stock-section"><h2 className="seller-stock-title">Mi Stock</h2>
   <div className="dairy-stock-visuals seller-stock-panel">
    {stock.length?<ul className="seller-inventory">{stock.map(account=><li key={account.product_id}><span className="seller-stock-product-name">{account.product_name}</span><div className="seller-stock-balance"><strong><IndicatorValue value={account.balance}/></strong><small>un. disponibles</small></div></li>)}</ul>:<p>Todavía no hay productos registrados.</p>}
    <Link className="seller-stock-movements" href="/admin/stock">Ver movimientos de stock <span aria-hidden="true">›</span></Link>
   </div>
  </section>
  {notice&&<p role="status">{notice}</p>}
  <section className="seller-dashboard-block"><h2 className="seller-stock-title">Mis ventas</h2>
   {deliveredSales.length?<ul className="seller-delivered-sales">{deliveredSales.map(sale=><li key={sale.id}><div className="seller-sale-heading"><strong>{sale.customer_name}</strong><span className={`seller-sale-status ${sale.payment_status==='paid'?'is-paid':''}`}>{sale.payment_status==='paid'?'Cobrada':'Pendiente de cobro'}</span></div><p>#{sale.number} · {formatDateOnly(sale.delivered_at)}</p><p>{sale.product_name} · {sale.package_count} un.</p><strong>{formatMoney(sale.total_amount)}</strong></li>)}</ul>:<p>Todavía no tenés ventas entregadas.</p>}
  </section>
  <SellerCommissionBalance sellerId={sellerId} statement={commissionStatement}/>
  <button type="button" className="seller-register-floating" onClick={()=>{setNotice('');setSelling(true);}}>Registrar venta</button>
  {selling&&<SaleModal initialOptions={initialSaleOptions} onClose={()=>setSelling(false)} onSaved={()=>{setSelling(false);setNotice('Venta registrada.');router.refresh();}}/>}
 </section>;
}
