-- Baja logica de elaboraciones; no modifica stock ni elimina auditoria.
begin;
alter table public.production_batches add column deleted_at timestamptz,
 add column deleted_by uuid references public.staff_profiles(id) on delete restrict;
alter table public.production_batch_events drop constraint production_batch_events_event_type_check;
alter table public.production_batch_events add constraint production_batch_events_event_type_check check(event_type in ('created','updated','deleted'));
create index production_active_date_idx on public.production_batches(elaboration_date desc) where deleted_at is null;
create or replace function public.save_production_batch(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.production_batches; result public.production_batches;
 batch_date date; liters numeric; provo integer; parme integer;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['elaboration_date','milk_liters','provolone_count','parmesan_count']::text[] <> '{}'::jsonb
  or coalesce(p_data->>'elaboration_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  or coalesce(p_data->>'milk_liters','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$'
  or coalesce(p_data->>'provolone_count','') !~ '^[0-9]{1,10}$'
  or coalesce(p_data->>'parmesan_count','') !~ '^[0-9]{1,10}$' then
  raise exception 'Invalid production fields' using errcode='22023';
 end if;
 begin batch_date:=(p_data->>'elaboration_date')::date;
 exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'Invalid date' using errcode='22023';
 end;
 liters:=(p_data->>'milk_liters')::numeric;
 provo:=(p_data->>'provolone_count')::integer;
 parme:=(p_data->>'parmesan_count')::integer;
 if p_id is null then
  insert into public.production_batches(elaboration_date,milk_liters,provolone_count,parmesan_count,created_by,updated_by)
   values(batch_date,liters,provo,parme,auth.uid(),auth.uid()) returning * into result;
 else
  select * into previous from public.production_batches where id=p_id for update;
  if not found or previous.deleted_at is not null then raise exception 'Production not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  update public.production_batches set elaboration_date=batch_date,milk_liters=liters,provolone_count=provo,
   parmesan_count=parme,updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 insert into public.production_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  values(result.id,auth.uid(),case when p_id is null then 'created' else 'updated' end,
   case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 return result.id;
end;
$$;
revoke all on function public.save_production_batch(uuid,integer,jsonb) from public,anon;
grant execute on function public.save_production_batch(uuid,integer,jsonb) to authenticated;
create function public.delete_production_batch(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.production_batches;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from public.production_batches where id=p_id for update;
 if not found or previous.deleted_at is not null then raise exception 'Production not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 update public.production_batches set deleted_at=now(),deleted_by=auth.uid(),updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id;
 insert into public.production_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  select id,auth.uid(),'deleted',to_jsonb(previous),to_jsonb(b) from public.production_batches b where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'production.deleted',jsonb_build_object('batch_id',p_id,'version',previous.version));
end;
$$;
revoke all on function public.delete_production_batch(uuid,integer) from public,anon;
grant execute on function public.delete_production_batch(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
