import PanelFooter from './PanelFooter';
import {hasPermission} from "@/lib/auth/permissions.mjs";
import MobileHeader from "./MobileHeader";
import StockDrawer from '@/components/production/StockDrawer';
import {getHomeNavigation} from '@/lib/admin/panel.mjs';
import {getPanelView} from '@/lib/admin/view-mode';
import {panelViews} from '@/lib/admin/view-mode.mjs';

export default async function AdminShell({ profile, children,backHref,showStock=false }) {
  const activeView=await getPanelView(profile);
  const views=panelViews(profile);
  const navigationRoles=[activeView];
  return <div className="panel-shell">
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader userName={profile.name} sections={getHomeNavigation(navigationRoles)} canManage={hasPermission(navigationRoles,"users.manage")} views={views} activeView={activeView}/>
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}
        {showStock&&hasPermission(profile.roles,'dairy_stock.read')&&<StockDrawer canManage={hasPermission(profile.roles,'production.manage')}/>}
      </div>
    </div>
      <PanelFooter backHref={backHref} roles={profile.roles} name={profile.name} email={profile.email}/>
  </div>;
}
