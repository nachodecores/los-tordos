import FloatingSettings from "./FloatingSettings";
import {Suspense} from "react";
import {hasPermission} from "@/lib/auth/permissions.mjs";
import HeaderPriceMetrics from "./HeaderPriceMetrics";
import LoadingSpinner from "./LoadingSpinner";
import MobileHeader from "./MobileHeader";

export default function AdminShell({ profile, children, indicatorPeriod,backHref }) {

  const footerDate = new Intl.DateTimeFormat("es-UY", {weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"America/Montevideo"}).format(new Date()).replace(",", "");
  return <div className="panel-shell">
    {hasPermission(profile.roles,"users.manage")&&<FloatingSettings canManage/>}
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader userName={profile.name} backHref={backHref} metrics={hasPermission(profile.roles,"production.manage")&&hasPermission(profile.roles,"dairy_customers.manage")?<Suspense fallback={<LoadingSpinner label="Cargando precios"/>}><HeaderPriceMetrics period={indicatorPeriod}/></Suspense>:null} />
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}</div>
    </div>
      <footer className="panel-footer"><span>Los Tordos</span><span>{footerDate}</span></footer>
  </div>;
}
