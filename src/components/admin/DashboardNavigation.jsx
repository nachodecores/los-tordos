import Link from 'next/link';
import {resultsFont} from './results-fonts';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import DispatchShortcut from './DispatchShortcut';
import ProductionShortcut from './ProductionShortcut';
import LinkLoading from './LinkLoading';
import {getPanelContent} from '@/lib/admin/panel.mjs';
export default function DashboardNavigation({roles}){
 const financial=hasPermission(roles,'production.manage')&&hasPermission(roles,'dairy_customers.manage');
 const retail=getPanelContent(roles).navigation.some(item=>item.group==='retail'&&item.href!=='/admin/products');
 return <nav className="dashboard-main-navigation" aria-label="Secciones de la aplicación">
  {financial&&<Link href="/admin/results" className={`dashboard-dispatch-banner dashboard-results-shortcut ${resultsFont.variable}`}><span className="dashboard-dispatch-title results-title">RESULTADOS</span><LinkLoading/></Link>}
  {hasPermission(roles,'dairy_stock.read')&&<Link href="/admin/stocks" className="dashboard-dispatch-banner dashboard-stocks-shortcut"><span className="dashboard-parmesan-row" aria-hidden="true">{Array.from({length:3},(_,row)=><span key={row}>{Array.from({length:8},(_,index)=><i key={index}/>)}</span>)}</span><span className="dashboard-dispatch-title">STOCKS</span><LinkLoading/></Link>}
  {hasPermission(roles,'dispatches.read')&&<DispatchShortcut/>}
  {hasPermission(roles,'production.edit')&&<ProductionShortcut/>}
  {retail&&<Link href="/admin/retail" className="dashboard-dispatch-banner dashboard-retail-shortcut"><span className="dashboard-dispatch-title"><span>VENTAS A</span><span>PARTICULARES</span></span><LinkLoading/></Link>}
 </nav>;
}
