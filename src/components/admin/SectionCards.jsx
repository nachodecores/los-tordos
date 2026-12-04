import Link from 'next/link';
import PanelIcon from './PanelIcon';

export default function SectionCards({items}){
 return <nav aria-label="Secciones de la aplicación"><ul className="panel-section-cards">
  {items.map(item=><li key={item.href} className={item.href==='/admin/dashboard'?'panel-section-featured':undefined}><Link href={item.href} className="panel-section-card">
   <span className="panel-section-card-icon"><PanelIcon name={item.icon}/></span>
   <span className="panel-section-card-label">{item.label}</span>
   <PanelIcon name="arrow" className="panel-section-card-arrow"/>
  </Link></li>)}
 </ul></nav>;
}
