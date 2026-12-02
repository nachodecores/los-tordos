-- Registro interno de fraccionamiento en queseria. Primera etapa: NO mueve stock.
begin;
create table public.portioning_batches (
 id uuid primary key default gen_random_uuid(),
 request_key uuid not null unique,
 request_data jsonb not null,
 portioning_date date not null check(portioning_date between date '0001-01-01' and date '9999-12-31'),
 cheese_type text not null check(cheese_type in ('provolone','parmesan')),
 whole_count integer not null check(whole_count>0),
 input_kg numeric(12,3) not null check(input_kg>0 and input_kg<1000000000),
 package_count integer not null check(package_count>0),
 output_kg numeric(12,3) not null check(output_kg>0 and output_kg<=input_kg),
 loss_kg numeric(12,3) generated always as (input_kg-output_kg) stored,
 version integer not null default 1 check(version>0),
 created_by uuid not null references public.staff_profiles(id) on delete restrict,
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 deleted_by uuid references public.staff_profiles(id) on delete restrict
);
create index portioning_batches_date_idx on public.portioning_batches(portioning_date desc,created_at desc,id) where deleted_at is null;
create table public.portioning_batch_events (
 id bigint generated always as identity primary key,
 batch_id uuid not null references public.portioning_batches(id) on delete restrict,
 actor_id uuid not null references public.staff_profiles(id) on delete restrict,
 event_type text not null check(event_type in ('created','updated','deleted')),
 occurred_at timestamptz not null default now(),
 before_data jsonb,
 after_data jsonb not null
);
create index portioning_batch_events_batch_idx on public.portioning_batch_events(batch_id,id desc);
alter table public.portioning_batches enable row level security;
alter table public.portioning_batch_events enable row level security;
revoke all on public.portioning_batches,public.portioning_batch_events from public,anon,authenticated;
grant select on public.portioning_batches,public.portioning_batch_events to authenticated;
create policy portioning_read on public.portioning_batches for select to authenticated using ((select private.has_access('production.manage')));
create policy portioning_events_read on public.portioning_batch_events for select to authenticated using ((select private.has_access('production.manage')));

create function public.save_portioning_batch(p_id uuid,p_version integer,p_key uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.portioning_batches; result public.portioning_batches; batch_date date;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['portioning_date','cheese_type','whole_count','input_kg','package_count','output_kg']::text[] <> '{}'::jsonb
  or coalesce(p_data->>'portioning_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  or coalesce(p_data->>'cheese_type','') not in ('provolone','parmesan')
  or coalesce(p_data->>'whole_count','') !~ '^[0-9]{1,10}$'
  or coalesce(p_data->>'package_count','') !~ '^[0-9]{1,10}$'
  or coalesce(p_data->>'input_kg','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$'
  or coalesce(p_data->>'output_kg','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$' then
  raise exception 'Invalid portioning fields' using errcode='22023';
 end if;
 begin batch_date:=(p_data->>'portioning_date')::date;
 exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid date' using errcode='22023'; end;
 if p_id is null then
  if p_key is null then raise exception 'Request key required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('portioning:'||p_key::text,0));
  select * into previous from public.portioning_batches where request_key=p_key;
  if found then
   if previous.created_by<>auth.uid() or previous.request_data is distinct from p_data or previous.deleted_at is not null then
    raise exception 'Request key already used' using errcode='22023';
   end if;
   return previous.id;
  end if;
  insert into public.portioning_batches(request_key,request_data,portioning_date,cheese_type,whole_count,input_kg,package_count,output_kg,created_by,updated_by)
   values(p_key,p_data,batch_date,p_data->>'cheese_type',(p_data->>'whole_count')::integer,(p_data->>'input_kg')::numeric,
    (p_data->>'package_count')::integer,(p_data->>'output_kg')::numeric,auth.uid(),auth.uid()) returning * into result;
 else
  select * into previous from public.portioning_batches where id=p_id and deleted_at is null for update;
  if not found then raise exception 'Portioning not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  update public.portioning_batches set portioning_date=batch_date,cheese_type=p_data->>'cheese_type',
   whole_count=(p_data->>'whole_count')::integer,input_kg=(p_data->>'input_kg')::numeric,
   package_count=(p_data->>'package_count')::integer,output_kg=(p_data->>'output_kg')::numeric,
   updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 insert into public.portioning_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  values(result.id,auth.uid(),case when p_id is null then 'created' else 'updated' end,
   case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 return result.id;
end;
$$;
create function public.delete_portioning_batch(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.portioning_batches; result public.portioning_batches;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from public.portioning_batches where id=p_id and deleted_at is null for update;
 if not found then raise exception 'Portioning not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 update public.portioning_batches set deleted_at=now(),deleted_by=auth.uid(),updated_by=auth.uid(),updated_at=now(),version=version+1
  where id=p_id returning * into result;
 insert into public.portioning_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  values(p_id,auth.uid(),'deleted',to_jsonb(previous),to_jsonb(result));
end;
$$;
revoke all on function public.save_portioning_batch(uuid,integer,uuid,jsonb),public.delete_portioning_batch(uuid,integer) from public,anon;
grant execute on function public.save_portioning_batch(uuid,integer,uuid,jsonb),public.delete_portioning_batch(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
