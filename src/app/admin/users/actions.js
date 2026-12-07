"use server";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/access";
import { normalizeEmail, validateRoles } from "@/lib/auth/permissions.mjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/supabase/config";

async function deliver(supabase, invitation) {
  let error;
  if (invitation.auth_user_id) {
    const { data: profile, error: profileError } = await supabase.from("staff_profiles").select("active,onboarding_required").eq("id", invitation.auth_user_id).single();
    if (profileError || !profile.active || !profile.onboarding_required) return { error: "Esta cuenta ya fue activada o está deshabilitada. Usá recuperación de acceso si corresponde." };
    ({ error } = await supabase.auth.resetPasswordForEmail(invitation.email, { redirectTo: appUrl("/auth/confirm") }));
  } else {
    ({ error } = await createAdminClient().auth.admin.inviteUserByEmail(invitation.email, { redirectTo: appUrl("/auth/confirm") }));
  }
  const { error: auditError } = await supabase.rpc("record_invitation_delivery", { p_id: invitation.id, p_success: !error });
  revalidatePath("/admin/users");
  if (error) return { error: "No se pudo enviar el correo. La invitación quedó guardada para volver a intentar." };
  if (auditError) return { error: "El correo se envió, pero no pudimos registrar su estado. Revisá la lista antes de reintentar." };
  return { success: "Correo enviado. La persona elegirá su propia contraseña." };
}
export async function inviteUser(_previous, form) {
  const { supabase } = await requireActor({ permission: "users.manage" });
  let email, roles, name;
  try {
    email = normalizeEmail(form.get("email"));
    roles = validateRoles(form.getAll("roles"));
    name = String(form.get("name") || "").trim();
    if (!name || name.length > 100) throw new Error("Ingresá un nombre de hasta 100 caracteres.");
    // Verifica la clave privada antes de reservar la invitación.
    createAdminClient();
  } catch (error) { return { error: error.message }; }
  const { data: id, error } = await supabase.rpc("reserve_staff_invitation", { p_email: email, p_name: name, p_roles: roles });
  if (error) return { error: "No pudimos crear la invitación. Revisá si ese correo ya figura en la lista." };
  const {data:invitation,error:readError}=await supabase.from('staff_invitations').select('id,email,auth_user_id').eq('id',id).single();
  revalidatePath('/admin/users');
  if(readError)return {error:'La invitación quedó registrada, pero no pudimos completar el envío. Recargá la página antes de reintentar.'};
  try { return await deliver(supabase, invitation); }
  catch { revalidatePath("/admin/users"); return { error: "La invitación quedó guardada, pero el envío no pudo completarse. Podés reintentar desde la lista." }; }
}
export async function resendInvitation(_previous, form) {
  const { supabase } = await requireActor({ permission: "users.manage" });
  const { data: invitation, error } = await supabase.from("staff_invitations").select("id,email,auth_user_id").eq(form.has("profile_id")?"auth_user_id":"id",String(form.get("profile_id")??form.get("id"))).single();
  if (error || !invitation) return { error: "No encontramos la invitación." };
  try { return await deliver(supabase, invitation); }
  catch { return { error: "No se pudo enviar el correo. Intentá nuevamente más tarde." }; }
}
export async function updateAccess(_previous, form) {
  const { supabase } = await requireActor({ permission: "users.manage" });
  let roles;
  try { roles = validateRoles(form.getAll("roles")); } catch (error) { return { error: error.message }; }
  const name = String(form.get("name") || "").trim();
  if (!name || name.length > 100) return { error: "Ingresá un nombre de hasta 100 caracteres." };
  const { error } = await supabase.rpc("update_staff_access", {
    p_id: String(form.get("id")), p_name: name, p_roles: roles, p_active: form.get("active") === "on",
  });
  if (error) return { error: error.code === "23514" ? "Debe quedar al menos otro administrador activo con su acceso configurado." : "No pudimos modificar el acceso. Recargá la página e intentá nuevamente." };
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { success: "Acceso actualizado. Los permisos se verifican nuevamente en cada operación." };
}

export async function deleteUser(id){
 const {supabase,profile}=await requireActor({permission:'users.manage'});
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return {error:'No pudimos identificar el usuario.'};
 if(id===profile.id)return {error:'No podés eliminar tu propia cuenta.'};
 const {error}=await supabase.rpc('delete_staff_user',{p_id:id});
 if(error)return {error:error.code==='23514'?'No se puede eliminar la propia cuenta ni el último administrador.':['PGRST202','42703'].includes(error.code)?'Falta aplicar la migración de eliminación de usuarios.':'No pudimos eliminar el usuario. Recargá la página y comprobá su estado.'};
 revalidatePath('/admin/users');
 revalidatePath('/admin/dashboard');
 return {success:true};
}
