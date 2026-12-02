"use client";
import { useEffect, useId, useState } from "react";
import PanelIcon from "./PanelIcon";
import { ROLES } from "@/lib/auth/permissions.mjs";
import { updateAccess } from "@/app/admin/users/actions";

function UserRow({ profile }) {
  const formId = useId();
  const [name, setName] = useState(profile.name);
  const [roles, setRoles] = useState(profile.roles);
  const [active, setActive] = useState(profile.active);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);
  useEffect(() => {
    if (!message || message.error) return;
    const timeout = setTimeout(() => setMessage(null), 2500);
    return () => clearTimeout(timeout);
  }, [message]);
  const disabled = !editing || pending;
  function changeRole(role, checked) {
    setRoles(previous => checked ? [...previous, role] : previous.filter(value => value !== role));
    setMessage(null);
  }
  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage(null);
    try {
      const result = await updateAccess({}, form);
      if (result.error) setMessage({ error: true, text: result.error });
      else {
        setName(name.trim());
        setEditing(false);
        setMessage({ text: "Guardado" });
      }
    } catch {
      setMessage({ error: true, text: "No pudimos confirmar el guardado. Revisá el estado antes de volver a intentar." });
    } finally { setPending(false); }
  }
  return <tr className={message?.error ? "dispatch-row-error" : ""} aria-busy={pending}>
    <td><input aria-label="Nombre del usuario" form={formId} name="name" required maxLength={100} value={name} disabled={disabled} onChange={event => { setName(event.target.value); setMessage(null); }} /></td>
    <td>{profile.email}</td>
    <td><fieldset className="users-table-roles"><legend className="commerce-visually-hidden">Roles de {profile.email}</legend>{Object.entries(ROLES).map(([role, label]) => <label key={role}><input form={formId} name="roles" type="checkbox" value={role} checked={roles.includes(role)} disabled={disabled} onChange={event => changeRole(role, event.target.checked)} />{label}</label>)}</fieldset></td>
    <td><label className="users-table-active"><input aria-label="Acceso habilitado" form={formId} name="active" type="checkbox" checked={active} disabled={disabled} onChange={event => { setActive(event.target.checked); setMessage(null); }} />{active ? "Habilitado" : "Deshabilitado"}</label>{active && profile.onboarding_required && <small>Pendiente de activación</small>}</td>
    <td className="dispatch-row-actions"><form id={formId} className="dispatch-row-buttons" onSubmit={submit}>
      <input type="hidden" name="id" value={profile.id} />
      <button type="submit" className="table-icon-button" aria-label="Guardar usuario" title={pending ? "Guardando…" : "Guardar"} disabled={disabled}><PanelIcon name="save" /></button>
      <button type="button" className="table-icon-button" aria-label="Editar usuario" title="Editar" disabled={editing || pending} onClick={() => { setEditing(true); setMessage(null); }}><PanelIcon name="edit" /></button>
    </form>{message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}</td>
  </tr>;
}
export default function UsersTable({ profiles }) {
  if (!profiles.length) return <p className="commerce-empty">Todavía no hay usuarios.</p>;
  return <div className="commerce-table-wrap dispatch-sheet users-sheet" role="region" aria-label="Tabla editable de usuarios" tabIndex={0}>
    <table className="commerce-table"><caption className="commerce-visually-hidden">Usuarios y permisos de acceso</caption><thead><tr><th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Roles</th><th scope="col">Acceso</th><th scope="col">Acciones</th></tr></thead>
      <tbody>{profiles.map(profile => <UserRow key={profile.id} profile={profile} />)}</tbody>
    </table>
  </div>;
}
