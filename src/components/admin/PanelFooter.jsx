"use client";
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import PanelIcon from './PanelIcon';
import AccountSheet from './AccountSheet';
export default function PanelFooter({roles=[],name,email}){
 const pathname=usePathname(),isDashboard=pathname==='/admin/dashboard'||pathname==='/admin';
 return <footer className="panel-footer">
  <Link href="/admin/dashboard" className="panel-footer-logo" aria-label="Los Tordos, Panel de Control"><Image src="/logos/logoletrasamarillo.jpg" alt="Los Tordos" width={123} height={40}/></Link>
  <AccountSheet name={name} email={email} roles={roles}/>
  {!isDashboard&&<Link href="/admin/dashboard" className="panel-footer-back" aria-label="Ir al inicio"><PanelIcon name="homeFilled"/></Link>}
 </footer>;
}
