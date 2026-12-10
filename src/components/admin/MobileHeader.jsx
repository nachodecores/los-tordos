"use client";
import Link from "next/link";
import Image from "next/image";
import {usePathname} from "next/navigation";
import PanelIcon from "./PanelIcon";
import UserAvatar from "./UserAvatar";
export default function MobileHeader({metrics,userName,backHref="/admin/dashboard"}){
 const pathname=usePathname(),isDashboard=pathname==="/admin/dashboard"||pathname==="/admin";
 return <header className="panel-mobile-header">
  <Link href={backHref} className="panel-mobile-logo" aria-label={isDashboard?"Los Tordos, Panel de Control":"Volver al Panel de Control"}>{isDashboard?<Image src="/logos/logochicoamarillo.svg" alt="" width={28} height={23}/>:<><PanelIcon name="home"/><span>Volver</span></>}</Link>
  {metrics&&<div className="header-price-slot">{metrics}</div>}
  <Link href="/admin/account" className="panel-header-account" aria-label={`Mi cuenta${userName?`: ${userName}`:''}`}><UserAvatar name={userName}/></Link>
 </header>;
}
