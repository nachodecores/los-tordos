import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { ROLES } from "@/lib/auth/permissions.mjs";
import AuthForm from "@/components/auth/AuthForm";
import { inviteUser } from "./actions";
import InviteUserSection from "@/components/admin/InviteUserSection";
import UsersTable from "@/components/admin/UsersTable";

function RoleFields({ selected = [], prefix }) {
  return <fieldset><legend>Roles</legend>{Object.entries(ROLES).map(([role, label]) =>
    <label key={role} htmlFor={prefix + role}><input id={prefix + role} name="roles" type="checkbox" value={role} defaultChecked={selected.includes(role)} />{label}</label>
  )}</fieldset>;
}
export default async function UsersPage() {
  const { supabase, profile } = await requireActor({ permission: "users.manage" });
  const profilesResult = await supabase.from("staff_profiles").select("id,email,name,roles,active,onboarding_required").order("created_at");
  if (profilesResult.error) return <AdminShell profile={profile}><h1>Usuarios</h1><p role="alert">No pudimos cargar los accesos. Intentá nuevamente más tarde.</p></AdminShell>;
  const profiles = profilesResult.data;
  return <AdminShell profile={profile}><div className="panel-users-page"><h1>Usuarios</h1>
    <p>Cada persona usa su propio correo y contraseña.</p>
    <UsersTable profiles={profiles} />
    <InviteUserSection>
      <AuthForm action={inviteUser} submitLabel="Enviar invitación">
        <label>Nombre<input name="name" autoComplete="name" required maxLength={100} /></label>
        <label>Correo<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <RoleFields prefix="invite-" />
      </AuthForm>
    </InviteUserSection>
    </div></AdminShell>;
}
