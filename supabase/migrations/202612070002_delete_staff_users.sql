-- Baja logica: conserva autores y referencias de ventas, stock y auditoria.
begin;
alter table public.staff_profiles add column deleted_at timestamptz;
alter table public.staff_profiles add constraint deleted_staff_inactive check(deleted_at is null or not active);
create function public.delete_staff_user(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.staff_profiles;
begin
 perform pg_advisory_xact_lock(74673001);
 if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_id is null then raise exception 'User required' using errcode='22023'; end if;
 if p_id=auth.uid() then raise exception 'Cannot delete own account' using errcode='23514'; end if;
 select * into previous from public.staff_profiles where id=p_id for update;
 if not found then raise exception 'User not found' using errcode='P0002'; end if;
 if previous.deleted_at is not null then return; end if;
 if previous.active and previous.roles @> array['admin']::text[] and not exists(
  select 1 from public.staff_profiles where id<>p_id and active and not onboarding_required and deleted_at is null and roles @> array['admin']::text[]
 ) then raise exception 'Cannot remove last administrator' using errcode='23514'; end if;
 update public.staff_profiles set active=false,deleted_at=now(),updated_at=now() where id=p_id;
 insert into public.access_audit(actor_id,target_id,action,details)
  values(auth.uid(),p_id,'user.deleted',jsonb_build_object('name',previous.name,'email',previous.email,'roles',previous.roles,'previous_active',previous.active));
end;
$$;
revoke all on function public.delete_staff_user(uuid) from public,anon;
grant execute on function public.delete_staff_user(uuid) to authenticated;
create or replace function public.update_staff_access(p_id uuid,p_name text,p_roles text[],p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare previous public.staff_profiles;
begin
  -- Serializa cambios de permisos, incluso desactivaciones simultáneas de administradores.
  perform pg_advisory_xact_lock(74673001);
  if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_active is null or array_position(p_roles,null) is not null or p_roles is null or cardinality(p_roles)<1
     or not (p_roles <@ array['admin','reparto','cobranzas','logistica']::text[])
     or p_name is null or length(trim(p_name)) not between 1 and 100 then
    raise exception 'Invalid access' using errcode = '22023';
  end if;
  select * into previous from public.staff_profiles where id = p_id for update;
  if previous.id is null or previous.deleted_at is not null then raise exception 'User not found' using errcode='P0002'; end if;
  if previous.active and previous.roles @> array['admin']::text[]
     and (not p_active or not (p_roles @> array['admin']::text[]))
     and not exists(select 1 from public.staff_profiles where id<>p_id and active and not onboarding_required and roles @> array['admin']::text[]) then
    raise exception 'Cannot remove last administrator' using errcode = '23514';
  end if;
  update public.staff_profiles set name=trim(p_name),roles=p_roles,active=p_active,updated_at=now() where id=p_id;
  insert into public.access_audit(actor_id,target_id,action,details)
    values(auth.uid(),p_id,'access.updated',jsonb_build_object(
      'previous',jsonb_build_object('name',previous.name,'roles',previous.roles,'active',previous.active),
      'next',jsonb_build_object('name',trim(p_name),'roles',p_roles,'active',p_active)));
end;
$$;



notify pgrst,'reload schema';
commit;
