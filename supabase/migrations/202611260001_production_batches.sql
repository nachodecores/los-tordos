-- Planilla de elaboraciones. No modifica stock ni estima pesos.
begin;

create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
  select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'production.manage' then p.roles @> array['admin']::text[]
    when 'stock.manage' then p.roles @> array['admin']::text[]
    when 'stock.read' then p.roles && array['admin','reparto']::text[]
    when 'staff.access' then true
    when 'users.manage' then p.roles @> array['admin']::text[]
    when 'catalog.manage' then p.roles @> array['admin']::text[]
    when 'customers.manage' then p.roles @> array['admin']::text[]
    when 'deliveries.manage' then p.roles @> array['admin']::text[]
    when 'deliveries.operate' then p.roles && array['admin','reparto']::text[]
    when 'collections.manage' then p.roles && array['admin','cobranzas']::text[]
    else false end
 );
$$;
revoke all on function private.has_access(text) from public,anon;
grant execute on function private.has_access(text) to authenticated;

create table public.production_batches (
 id uuid primary key default gen_random_uuid(),
 elaboration_date date not null check(elaboration_date between date '0001-01-01' and date '9999-12-31'),
 milk_liters numeric(12,3) not null check(milk_liters>0 and milk_liters<1000000000),
 provolone_count integer not null check(provolone_count>=0),
 parmesan_count integer not null check(parmesan_count>=0),
 version integer not null default 1 check(version>0),
 created_by uuid not null references public.staff_profiles(id) on delete restrict,
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(provolone_count>0 or parmesan_count>0)
);
-- La fecha no es unica: permite varias elaboraciones en un mismo dia.
create index production_batches_date_idx on public.production_batches(elaboration_date desc,created_at desc,id);
create table public.production_batch_events (
 id bigint generated always as identity primary key,
 batch_id uuid not null references public.production_batches(id) on delete restrict,
 actor_id uuid not null references public.staff_profiles(id) on delete restrict,
 event_type text not null check(event_type in ('created','updated')),
 occurred_at timestamptz not null default now(),
 before_data jsonb,
 after_data jsonb not null
);
create index production_batch_events_batch_idx on public.production_batch_events(batch_id,id desc);
alter table public.production_batches enable row level security;
alter table public.production_batch_events enable row level security;
revoke all on public.production_batches,public.production_batch_events from public,anon,authenticated;
grant select on public.production_batches,public.production_batch_events to authenticated;
create policy production_read on public.production_batches for select to authenticated using ((select private.has_access('production.manage')));
create policy production_events_read on public.production_batch_events for select to authenticated using ((select private.has_access('production.manage')));

create function public.save_production_batch(p_id uuid,p_version integer,p_data jsonb) returns uuid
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
  if not found then raise exception 'Production not found' using errcode='P0002'; end if;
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
notify pgrst,'reload schema';
commit;
