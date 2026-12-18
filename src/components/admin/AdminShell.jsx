import PanelFooter from './PanelFooter';
import {hasPermission} from "@/lib/auth/permissions.mjs";
import MobileHeader from "./MobileHeader";
import StockDrawer from '@/components/production/StockDrawer';
import {getHomeNavigation} from '@/lib/admin/panel.mjs';

export default function AdminShell({ profile, children,backHref,showStock=false }) {

  return <div className="panel-shell">
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader userName={profile.name} sections={getHomeNavigation(profile.roles)} canManage={hasPermission(profile.roles,"users.manage")} />
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}</div>
    </div>
      {showStock&&hasPermission(profile.roles,'dairy_stock.read')&&<StockDrawer canManage={hasPermission(profile.roles,'production.manage')}/>}
      <PanelFooter backHref={backHref} roles={profile.roles} name={profile.name} email={profile.email}/>
  </div>;
}
