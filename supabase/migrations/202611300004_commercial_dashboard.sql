-- Indicadores de ventas de hormas. No incluye paquetes, movimientos internos ni fundicion.
begin;
create function public.commercial_dashboard(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; produced record; average_provo numeric; average_parme numeric; estimated_kg numeric;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 if p_start is null or p_end is null or p_start>p_end then raise exception 'Invalid period' using errcode='22023'; end if;
 with sales as (
  select d.*,v.provolone_price_per_kg,v.parmesan_price_per_kg
  from public.dairy_dispatches d left join public.dairy_dispatch_valuations v on v.dispatch_id=d.id
  where d.deleted_at is null and d.destination='customer' and d.dispatch_date between p_start and p_end
   and (d.provolone_count>0 or d.parmesan_count>0)
 )
 select jsonb_build_object(
  'provolone_count',coalesce(sum(provolone_count),0)::text,
  'parmesan_count',coalesce(sum(parmesan_count),0)::text,
  'provolone_kg',coalesce(sum(provolone_kg) filter(where provolone_count>0),0)::text,
  'parmesan_kg',coalesce(sum(parmesan_kg) filter(where parmesan_count>0),0)::text,
  'provolone_weighed_count',coalesce(sum(provolone_count) filter(where provolone_kg is not null),0)::text,
  'parmesan_weighed_count',coalesce(sum(parmesan_count) filter(where parmesan_kg is not null),0)::text,
  'amount',coalesce(sum(
   case when provolone_count>0 and provolone_kg is not null and provolone_price_per_kg is not null then round(provolone_kg*provolone_price_per_kg,2) else 0 end+
   case when parmesan_count>0 and parmesan_kg is not null and parmesan_price_per_kg is not null then round(parmesan_kg*parmesan_price_per_kg,2) else 0 end
  ),0)::text,
  'customers',count(distinct customer_id)::text,
  'dispatches',count(*)::text,
  'pending_weights',count(*) filter(where (provolone_count>0 and provolone_kg is null) or (parmesan_count>0 and parmesan_kg is null))::text,
  'pending_values',count(*) filter(where (provolone_count>0 and (provolone_kg is null or provolone_price_per_kg is null))
    or (parmesan_count>0 and (parmesan_kg is null or parmesan_price_per_kg is null)))::text
 ) into result from sales;
 average_provo:=(result->>'provolone_kg')::numeric/nullif((result->>'provolone_weighed_count')::numeric,0);
 average_parme:=(result->>'parmesan_kg')::numeric/nullif((result->>'parmesan_weighed_count')::numeric,0);
 select coalesce(sum(milk_liters),0) as milk,coalesce(sum(provolone_count),0) as provo,
  coalesce(sum(parmesan_count),0) as parme,count(*) as batches into produced
  from public.production_batches where deleted_at is null and elaboration_date between p_start and p_end;
 -- No divide leche entre despachos: estima la produccion a partir de las hormas elaboradas.
 if produced.batches>0 and (produced.provo=0 or average_provo is not null) and (produced.parme=0 or average_parme is not null) then
  estimated_kg:=produced.provo*coalesce(average_provo,0)+produced.parme*coalesce(average_parme,0);
 end if;
 result:=result||jsonb_build_object('provolone_average_kg',round(average_provo,3)::text,
  'parmesan_average_kg',round(average_parme,3)::text,'production_batches',produced.batches::text,
  'milk_liters',produced.milk::text,'estimated_production_kg',round(estimated_kg,3)::text,
  'liters_per_kg',round(produced.milk/nullif(estimated_kg,0),2)::text);
 return result;
end;
$$;
revoke all on function public.commercial_dashboard(date,date) from public,anon;
grant execute on function public.commercial_dashboard(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
