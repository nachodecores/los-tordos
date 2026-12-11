-- Valores sugeridos con vigencia diaria. No modifica elaboraciones existentes.
begin;
create table public.production_defaults (
 effective_date date primary key,
 provolone_count integer not null check(provolone_count>=0),
 parmesan_count integer not null check(parmesan_count>=0),
 version integer not null default 1 check(version>0),
 updated_by uuid references public.staff_profiles(id) on delete restrict,
 updated_at timestamptz not null default now(),
 check(provolone_count>0 or parmesan_count>0)
);
alter table public.production_defaults enable row level security;
revoke all on public.production_defaults from public,anon,authenticated;
insert into public.production_defaults(effective_date,provolone_count,parmesan_count)
 values('0001-01-01',18,4),('2026-12-11',22,2);

create function public.get_production_defaults(p_date date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.edit') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_date is null then raise exception 'Date required' using errcode='22023'; end if;
 select to_jsonb(d) into result from public.production_defaults d where effective_date<=p_date order by effective_date desc limit 1;
 return result;
end;
$$;
create function public.save_production_defaults(p_provolone integer,p_parmesan integer,p_date date,p_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare previous public.production_defaults; today date:=(now() at time zone 'America/Montevideo')::date;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_provolone is null or p_parmesan is null or p_provolone<0 or p_parmesan<0 or (p_provolone=0 and p_parmesan=0) then raise exception 'Invalid quantities' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(74673042);
 select * into previous from public.production_defaults where effective_date<=today order by effective_date desc limit 1 for update;
 if p_date is distinct from previous.effective_date or p_version is distinct from previous.version then raise exception 'Defaults changed' using errcode='40001'; end if;
 insert into public.production_defaults(effective_date,provolone_count,parmesan_count,updated_by)
 values(today,p_provolone,p_parmesan,auth.uid())
 on conflict(effective_date) do update set provolone_count=excluded.provolone_count,parmesan_count=excluded.parmesan_count,
 version=production_defaults.version+1,updated_by=auth.uid(),updated_at=now();
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'production.defaults_updated',jsonb_build_object('previous',to_jsonb(previous),'next',public.get_production_defaults(today)));
 return public.get_production_defaults(today);
end;
$$;
revoke all on function public.get_production_defaults(date),public.save_production_defaults(integer,integer,date,integer) from public,anon;
grant execute on function public.get_production_defaults(date),public.save_production_defaults(integer,integer,date,integer) to authenticated;

create or replace function private.fill_standard_production(p_today date) returns integer
language plpgsql security definer set search_path='' as $$
declare config private.standard_production_schedule; day date; result public.production_batches; added integer:=0;
begin
 if p_today is null then raise exception 'Date required'; end if;
 select * into config from private.standard_production_schedule where singleton for update;
 if not config.enabled or config.starts_on is null or p_today-1<=config.processed_until then return 0; end if;
 -- Serializa el control de existencia con altas manuales concurrentes.
 lock table public.production_batches in share row exclusive mode;
 day:=greatest(config.starts_on,config.processed_until+1);
 while day<p_today loop
  -- Una baja intencional tambien cuenta como registro: no se recrea.
  if extract(isodow from day) between 1 and 5
   and not exists(select 1 from public.production_batches where elaboration_date=day) then
   insert into public.production_batches(elaboration_date,milk_liters,provolone_count,parmesan_count,creation_source,created_by,updated_by,comment)
    values(day,1000,(select provolone_count from public.production_defaults where effective_date<=day order by effective_date desc limit 1),(select parmesan_count from public.production_defaults where effective_date<=day order by effective_date desc limit 1),'automatic',null,null,null) returning * into result;
   insert into public.production_batch_events(batch_id,actor_id,event_type,after_data)
    values(result.id,null,'created',to_jsonb(result));
   insert into public.access_audit(action,details) values('production.automatically_created',jsonb_build_object('batch_id',result.id,'date',day));
   added:=added+1;
  end if;
  day:=day+1;
 end loop;
 update private.standard_production_schedule set processed_until=p_today-1 where singleton;
 return added;
end;
$$;
notify pgrst,'reload schema';
commit;
