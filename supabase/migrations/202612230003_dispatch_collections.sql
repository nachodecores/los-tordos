-- Cobro mayorista por fila entregada, sin modificar cantidades, precios ni stock.
begin;
alter table public.dairy_dispatches
 add column collected boolean not null default false,
 add column collection_updated_at timestamptz,
 add column collection_updated_by uuid references public.staff_profiles(id) on delete restrict,
 add constraint dispatch_collection_requires_delivery check(not collected or delivered);
create function public.set_dairy_dispatch_collection(p_id uuid,p_version integer,p_collected boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_dispatches; result public.dairy_dispatches; day date;
begin
 if not private.has_access('collections.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_collected is null then raise exception 'Invalid collection' using errcode='22023'; end if;
 select dispatch_date into day from public.dairy_dispatches where id=p_id;
 if not found then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||day::text,0));
 select * into previous from public.dairy_dispatches where id=p_id for update;
 if previous.deleted_at is not null then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if not previous.delivered then raise exception 'Delivery required' using errcode='23514'; end if;
 if previous.collected=p_collected then return previous.id; end if;
 update public.dairy_dispatches set collected=p_collected,collection_updated_at=now(),collection_updated_by=auth.uid(),
 updated_at=now(),updated_by=auth.uid(),version=version+1 where id=p_id returning * into result;
 insert into public.dairy_dispatch_events(dispatch_id,actor_id,before_data,after_data)
 values(p_id,auth.uid(),to_jsonb(previous),to_jsonb(result));
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),case when p_collected then 'dispatch.collected' else 'dispatch.collection_reverted' end,jsonb_build_object('dispatch_id',p_id,'date',day));
 return p_id;
end;
$$;
revoke all on function public.set_dairy_dispatch_collection(uuid,integer,boolean) from public,anon;
grant execute on function public.set_dairy_dispatch_collection(uuid,integer,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
