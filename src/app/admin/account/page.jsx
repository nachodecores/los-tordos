import Link from "next/link";
import { requireActor } from "@/lib/auth/access";
import { ROLES } from "@/lib/auth/permissions.mjs";
import AdminShell from "@/components/admin/AdminShell";
import PanelIcon from "@/components/admin/PanelIcon";
import { logout } from "@/app/auth/actions";

export default async function AccountPage() {
  const { profile, user } = await requireActor();
  return <AdminShell profile={profile}>
    <section className="panel-account-card" aria-label="Mi cuenta">
      <dl className="panel-account-data"><div><dt>Nombre</dt><dd>{profile.name}</dd></div><div><dt>Correo de acceso</dt><dd>{user.email}</dd></div><div><dt>Roles asignados</dt><dd>{profile.roles.map((role) => ROLES[role] || role).join(" · ")}</dd></div></dl>
      <div className="panel-account-actions">
        <Link href="/auth/password" className="panel-primary-link">Cambiar contraseña <PanelIcon name="arrow" /></Link>
        <form action={logout}><button type="submit" className="panel-logout">Cerrar sesión</button></form>
      </div>
    </section>
  </AdminShell>;
}
