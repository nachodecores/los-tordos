import {Suspense} from "react";
import {hasPermission} from "@/lib/auth/permissions.mjs";
import HeaderPriceMetrics from "./HeaderPriceMetrics";
import LoadingSpinner from "./LoadingSpinner";
import Link from "next/link";
import Image from "next/image";
import { getPanelContent } from "@/lib/admin/panel.mjs";
import AdminNav from "./AdminNav";
import MobileHeader from "./MobileHeader";

export default function AdminShell({ profile, children, indicatorPeriod }) {
  const panel = getPanelContent(profile.roles);
  const footerDate = new Intl.DateTimeFormat("es-UY", {weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"America/Montevideo"}).format(new Date()).replace(",", "");
  return <div className="panel-shell">
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader items={panel.navigation} metrics={hasPermission(profile.roles,"production.manage")&&hasPermission(profile.roles,"dairy_customers.manage")?<Suspense fallback={<LoadingSpinner label="Cargando precios"/>}><HeaderPriceMetrics period={indicatorPeriod}/></Suspense>:null} />
    <aside className="panel-sidebar">
      <Link href="/admin/dashboard" className="panel-brand" aria-label="Los Tordos, Panel de Control">
        <Image src="/logos/logochicoamarillo.svg" alt="" width={32} height={26} />
        <span>LOS TORDOS<small>Panel de gestión</small></span>
      </Link>
      <AdminNav items={panel.navigation.filter(item=>item.href!=="/admin/account")} />
      <AdminNav items={panel.navigation.filter(item=>item.href==="/admin/account")} className="panel-account-nav" label="Mi cuenta" />
    </aside>
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}</div>
      <footer className="panel-footer">{hasPermission(profile.roles,"users.manage")&&<Link href="/admin/users" className="panel-footer-users">gestión de usuarios de la app</Link>}<span>Los Tordos</span><span>{footerDate}</span></footer>
    </div>
  </div>;
}
