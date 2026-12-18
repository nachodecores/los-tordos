"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';

import SaleModal from './SaleModal';
import IndicatorValue from '@/components/admin/IndicatorValue';
import SellerCommissionBalance from './SellerCommissionBalance';

import SellerOrders from './SellerOrders';

export default function SellerDashboard({stock,orders=[],initialSaleOptions,sellerId,commissionStatement}){
 const router=useRouter();
 const [notice,setNotice]=useState('');
 const [selling,setSelling]=useState(false);
 return <section className="seller-dashboard" aria-label="Mi actividad de ventas">
  <section id="mi-stock" className="seller-dashboard-block seller-stock-section"><div className="dispatch-toolbar dispatch-page-heading stock-section-heading"><div className="panel-page-heading"><h2 aria-label="Mi Stock"><svg className="stock-title-lettering" viewBox="0 0 600 100" aria-hidden="true" focusable="false"><text x="600" y="100" textAnchor="end" fontSize="94" letterSpacing="-7">MI STOCK</text></svg></h2></div></div>
   <div className="dairy-stock-visuals seller-stock-panel">
    {stock.length?<ul className="seller-inventory">{stock.map(account=><li key={account.product_id}><span className="seller-stock-product-name">{account.product_name}</span><div className="seller-stock-balance"><strong><IndicatorValue value={account.balance}/></strong><small>un. disponibles</small></div></li>)}</ul>:<p>Todavía no hay productos registrados.</p>}
    <Link className="seller-stock-movements" href="/admin/stock">Ver movimientos de stock <span aria-hidden="true">›</span></Link>
   </div>
  </section>
  {notice&&<p role="status">{notice}</p>}
  <SellerOrders orders={orders} onNew={()=>{setNotice('');setSelling(true);}} onNotice={setNotice}/>
  <SellerCommissionBalance sellerId={sellerId} statement={commissionStatement}/>
  {selling&&<SaleModal initialOptions={initialSaleOptions} onClose={()=>setSelling(false)} onSaved={()=>{setSelling(false);setNotice('Venta registrada.');router.refresh();}}/>}

 </section>;
}
