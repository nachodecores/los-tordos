-- Carga estandar al cerrar dias habiles. Activar luego con el script manual de Cron.
-- No completa fechas anteriores a la activacion. No crea usuarios tecnicos.
begin;
alter table public.production_batches add column creation_source text not null default 'manual' check(creation_source in ('manual','automatic'));
alter table public.production_batches alter column created_by drop not null,alter column updated_by drop not null;
alter table public.production_batches add constraint production_manual_authors check(creation_source='automatic' or (created_by is not null and updated_by is not null));
alter table public.production_batch_events alter column actor_id drop not null;
alter table public.production_batch_events add constraint production_system_event check(actor_id is not null or (event_type='created' and after_data->>'creation_source'='automatic'));

create table private.standard_production_schedule (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 starts_on date,
 processed_until date,
 check((starts_on is null)=(processed_until is null))
);
alter table private.standard_production_schedule enable row level security;
revoke all on private.standard_production_schedule from public,anon,authenticated;
insert into private.standard_production_schedule(singleton) values(true);

-- Las altas manuales siguen admitiendo varias elaboraciones diarias.
-- Si ya hay una carga automatica vigente para ese dia, hay que editarla.
create function private.guard_automatic_production() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.creation_source='manual' and exists(select 1 from public.production_batches b
  where b.elaboration_date=new.elaboration_date and b.creation_source='automatic' and b.deleted_at is null) then
  raise exception 'Ya existe una elaboracion automatica para esa fecha. Editar ese registro.' using errcode='23505';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_automatic_production() from public,anon,authenticated;
create trigger guard_automatic_production before insert on public.production_batches for each row execute function private.guard_automatic_production();

-- Solo el planificador/propietario puede invocarla; la fecha es inyectable en pruebas.
create function private.fill_standard_production(p_today date) returns integer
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
    values(day,1000,18,4,'automatic',null,null,null) returning * into result;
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
revoke all on function private.fill_standard_production(date) from public,anon,authenticated;
create function private.run_standard_production() returns integer
language sql security definer set search_path='' as $$
 select private.fill_standard_production((now() at time zone 'America/Montevideo')::date);
$$;
revoke all on function private.run_standard_production() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;