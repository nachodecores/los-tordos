-- Peso medio ponderado de todas las hormas despachadas con peso conocido.
begin;
create function public.commercial_dashboard_historical_weights() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select jsonb_build_object(
  'provolone_average_kg',round(sum(provolone_kg) filter(where provolone_count>0 and provolone_kg is not null)/nullif(sum(provolone_count) filter(where provolone_count>0 and provolone_kg is not null),0),3)::text,
  'parmesan_average_kg',round(sum(parmesan_kg) filter(where parmesan_count>0 and parmesan_kg is not null)/nullif(sum(parmesan_count) filter(where parmesan_count>0 and parmesan_kg is not null),0),3)::text,
  'provolone_weighed_count',coalesce(sum(provolone_count) filter(where provolone_count>0 and provolone_kg is not null),0)::text,
  'parmesan_weighed_count',coalesce(sum(parmesan_count) filter(where parmesan_count>0 and parmesan_kg is not null),0)::text
 ) into result from public.dairy_dispatches where deleted_at is null;
 return result;
end;
$$;
revoke all on function public.commercial_dashboard_historical_weights() from public,anon;
grant execute on function public.commercial_dashboard_historical_weights() to authenticated;
notify pgrst,'reload schema';
commit;
