-- Produccion no modifica pedidos ya entregados. La guarda se aplica a todas las RPC.
begin;
create function private.guard_delivered_dispatch_production() returns trigger
language plpgsql security definer set search_path='' as $$
declare roles text[]; active_view text:=nullif(current_setting('app.dispatch_actor_view',true),'');
begin
 if old.delivered then
  select p.roles into roles from public.staff_profiles p where p.id=auth.uid();
  if roles @> array['produccion']::text[] and (
   active_view='produccion' or not(roles && array['admin','logistica']::text[])
  ) then
   raise exception 'Delivered dispatch is locked for production' using errcode='42501';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.guard_delivered_dispatch_production() from public,anon,authenticated;
create trigger guard_delivered_dispatch_production before update on public.dairy_dispatches
 for each row execute function private.guard_delivered_dispatch_production();
notify pgrst,'reload schema';
commit;
