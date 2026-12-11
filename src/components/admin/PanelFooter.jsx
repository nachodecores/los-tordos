"use client";
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import PanelIcon from './PanelIcon';
export default function PanelFooter({backHref='/admin/dashboard'}){
 const pathname=usePathname(),isDashboard=pathname==='/admin/dashboard'||pathname==='/admin';
 return <footer className="panel-footer">
  <Link href="/admin/dashboard" className="panel-footer-logo" aria-label="Los Tordos, Panel de Control"><Image src="/logos/logoletrasamarillo.jpg" alt="Los Tordos" width={123} height={40}/></Link>
  {!isDashboard&&<Link href={backHref} className="panel-footer-back"><PanelIcon name="back"/><span>Volver</span></Link>}
 </footer>;
}
