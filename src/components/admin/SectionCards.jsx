import LinkLoading from "./LinkLoading";
import Link from 'next/link';
import Image from 'next/image';
import PanelIcon from './PanelIcon';

export default function SectionCards({items,children,label="Secciones de la aplicación"}){
 return <nav aria-label={label}><ul className="panel-section-cards">
  {items.map(item=><li key={item.href} className={item.href==='/admin/dashboard'?'panel-section-featured':undefined}><Link href={item.href} className={`panel-section-card${item.href==='/admin/dispatches'?' panel-section-card-dispatches':''}`}>
   {item.href==='/admin/dispatches'&&<Image src="/images/despachos.jpeg" alt="" fill sizes="(max-width: 1100px) 50vw, 33vw" className="panel-section-card-photo"/>}
   {!item.hideIcon&&<span className="panel-section-card-icon"><PanelIcon name={item.icon}/></span>}
   <span className="panel-section-card-label">{item.label}</span>
   {!item.hideIcon&&<PanelIcon name="arrow" className="panel-section-card-arrow"/>}<LinkLoading/>
  </Link></li>)}
  {children}
 </ul></nav>;
}
