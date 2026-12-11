-- Repone la RPC de baja logica de filas. No elimina registros al ejecutar esta migracion.
-- Conserva auditoria, control de version y los triggers vigentes de stock.
begin;
create or replace function public.delete_dairy_dispatch_row(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_dispatches; dispatch_day date;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select dispatch_date into dispatch_day from public.dairy_dispatches where id=p_id;
 if not found then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||dispatch_day::text,0));
 select * into previous from public.dairy_dispatches where id=p_id for update;
 if not found or previous.deleted_at is not null then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 update public.dairy_dispatches set deleted_at=now(),deleted_by=auth.uid(),updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id;
 insert into public.dairy_dispatch_events(dispatch_id,actor_id,before_data,after_data)
  select id,auth.uid(),to_jsonb(previous),to_jsonb(d) from public.dairy_dispatches d where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_dispatch.row_deleted',jsonb_build_object('dispatch_id',p_id,'date',previous.dispatch_date,'version',previous.version));
end;
$$;
revoke all on function public.delete_dairy_dispatch_row(uuid,integer) from public,anon;
grant execute on function public.delete_dairy_dispatch_row(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
