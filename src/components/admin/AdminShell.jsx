import PanelFooter from './PanelFooter';
import {hasPermission} from "@/lib/auth/permissions.mjs";
import MobileHeader from "./MobileHeader";

export default function AdminShell({ profile, children,backHref }) {

  return <div className="panel-shell">
    <a href="#panel-content" className="panel-skip">Ir al contenido</a>
    <MobileHeader userName={profile.name} roles={profile.roles} canManage={hasPermission(profile.roles,"users.manage")} />
    <div className="panel-workspace">
      <div id="panel-content" className="panel-content" tabIndex={-1}>{children}</div>
    </div>
      <PanelFooter backHref={backHref}/>
  </div>;
}
