import Link from 'next/link';
import {resultsFont} from './results-fonts';
import DispatchShortcut from './DispatchShortcut';
import ProductionShortcut from './ProductionShortcut';
import LinkLoading from './LinkLoading';
import {getHomeNavigation} from '@/lib/admin/panel.mjs';
export default function DashboardNavigation({roles}){
 const sections=getHomeNavigation(roles);
 const visible=href=>sections.some(item=>item.href===href);
 const financial=visible('/admin/results'),retail=visible('/admin/retail');
 return <nav className="dashboard-main-navigation" aria-label="Secciones de la aplicación">
  {visible('/admin/dispatches')&&<DispatchShortcut/>}
  {visible('/admin/production')&&<ProductionShortcut/>}
  {retail&&<Link href="/admin/retail" className="dashboard-dispatch-banner dashboard-retail-shortcut"><span className="dashboard-dispatch-title"><span>VENTAS AL</span><span>POR MENOR</span></span><LinkLoading/></Link>}
  {financial&&<Link href="/admin/results" className={`dashboard-dispatch-banner dashboard-results-shortcut ${resultsFont.variable}`}><span className="dashboard-dispatch-title results-title">RESULTADOS</span><LinkLoading/></Link>}
 </nav>;
}
