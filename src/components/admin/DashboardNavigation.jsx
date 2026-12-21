import Link from 'next/link';
import {resultsFont} from './results-fonts';
import DispatchShortcut from './DispatchShortcut';
import ProductionShortcut from './ProductionShortcut';
import LinkLoading from './LinkLoading';
import {getHomeNavigation,getPanelContent} from '@/lib/admin/panel.mjs';
import RetailShortcut from './RetailShortcut';
export default function DashboardNavigation({roles}){
 const sections=getHomeNavigation(roles);
 const visible=href=>sections.some(item=>item.href===href);
 const financial=visible('/admin/results');
 const retail=getPanelContent(roles).navigation.filter(item=>item.group==='retail'&&item.href!=='/admin/products').map(item=>({...item,label:item.href==='/admin/stock'?'Vendedores e Inventarios':'Clientes particulares'}));
 return <nav className="dashboard-main-navigation" aria-label="Secciones de la aplicación">
  {visible('/admin/dispatches')&&<DispatchShortcut/>}
  {visible('/admin/production')&&<ProductionShortcut/>}
  {retail.length>0&&<RetailShortcut items={retail}/>}
  {financial&&<Link href="/admin/results" className={`dashboard-dispatch-banner dashboard-results-shortcut ${resultsFont.variable}`}><span className="dashboard-dispatch-title results-title">RESULTADOS</span><LinkLoading/></Link>}
 </nav>;
}
