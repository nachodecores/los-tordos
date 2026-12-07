-- Permite volver a invitar a una cuenta dada de baja sin duplicar usuarios ni perder antecedentes.
begin;
create or replace function public.reserve_staff_invitation(p_email text,p_name text,p_roles text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invitation_id uuid; previous public.staff_profiles; invitation public.staff_invitations;
begin
  perform pg_advisory_xact_lock(74673001);
  if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_email is null or p_name is null or p_roles is null or array_position(p_roles,null) is not null or p_email <> lower(trim(p_email)) or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(trim(p_name)) not between 1 and 100 or cardinality(p_roles) < 1
    or not (p_roles <@ array['admin','reparto','cobranzas','logistica']::text[]) then
    raise exception 'Invalid invitation' using errcode = '22023';
  end if;
  select * into previous from public.staff_profiles where email=p_email for update;
  if found then
   if previous.deleted_at is null then raise exception 'User already exists' using errcode='23505'; end if;
   select * into invitation from public.staff_invitations where email=p_email for update;
   if invitation.id is not null and invitation.auth_user_id is distinct from previous.id then
    raise exception 'Invitation account mismatch' using errcode='23514';
   end if;
   -- Una invitacion nueva no debe rehabilitar sesiones antiguas.
   delete from auth.sessions where user_id=previous.id;
   update public.staff_profiles set deleted_at=null,active=true,onboarding_required=true,
    name=trim(p_name),roles=p_roles,updated_at=now() where id=previous.id;
   if invitation.id is null then
    insert into public.staff_invitations(email,name,roles,invited_by,auth_user_id)
     values(p_email,trim(p_name),p_roles,auth.uid(),previous.id) returning id into invitation_id;
   else
    update public.staff_invitations set name=trim(p_name),roles=p_roles,invited_by=auth.uid(),
     delivery_status='pending',sent_at=null where id=invitation.id returning id into invitation_id;
   end if;
   insert into public.access_audit(actor_id,target_id,action,details)
    values(auth.uid(),previous.id,'user.reinvited',jsonb_build_object('invitation_id',invitation_id,
     'previous',jsonb_build_object('name',previous.name,'roles',previous.roles,'deleted_at',previous.deleted_at),
     'name',trim(p_name),'roles',p_roles));
   return invitation_id;
  end if;
  insert into public.staff_invitations(email,name,roles,invited_by)
    values(p_email,trim(p_name),p_roles,auth.uid()) returning id into invitation_id;
  insert into public.access_audit(actor_id,action,details)
    values(auth.uid(),'invitation.created',jsonb_build_object('invitation_id',invitation_id,'roles',p_roles));
  return invitation_id;
end;
$$;

notify pgrst,'reload schema';
commit;
