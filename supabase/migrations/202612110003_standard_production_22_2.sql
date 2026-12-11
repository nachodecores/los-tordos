-- Nuevo estandar desde el 11/12/26. No modifica elaboraciones ya registradas.
begin;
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
    values(day,1000,case when day>=date '2026-12-11' then 22 else 18 end,case when day>=date '2026-12-11' then 2 else 4 end,'automatic',null,null,null) returning * into result;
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
commit;
