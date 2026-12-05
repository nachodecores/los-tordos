import Link from "next/link";
import Image from "next/image";
import { getPanelContent } from "@/lib/admin/panel.mjs";
import AdminNav from "./AdminNav";
import MobileHeader from "./MobileHeader";

export default function AdminShell({ profile, children }) {
  const panel = getPanelContent(profile.roles);
  const footerDate = new Intl.DateTimeFormat("es-UY", {weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"America/Montevideo"}).format(new Date()).replace(",", "");
  return <div className="panel-shell">
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader items={panel.navigation} />
    <aside className="panel-sidebar">
      <Link href="/admin" className="panel-brand" aria-label="Los Tordos, inicio">
        <Image src="/logos/logochicoamarillo.svg" alt="" width={32} height={26} />
        <span>LOS TORDOS<small>Panel de gestión</small></span>
      </Link>
      <AdminNav items={panel.navigation.filter(item=>item.href!=="/admin/account")} />
      <AdminNav items={panel.navigation.filter(item=>item.href==="/admin/account")} className="panel-account-nav" label="Mi cuenta" />
    </aside>
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}</div>
      <footer className="panel-footer"><span>Los Tordos</span><span>{footerDate}</span></footer>
    </div>
  </div>;
}
