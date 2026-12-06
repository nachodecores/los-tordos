-- Promedios ponderados de precios historicos de venta de hormas, en UYU/kg.
begin;
create function public.commercial_dashboard_weighted_prices(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end then raise exception 'Invalid period' using errcode='22023'; end if;
 with lines as (
  select product,kg,price from public.dairy_dispatches d
  left join public.dairy_dispatch_valuations v on v.dispatch_id=d.id
  cross join lateral (values
   ('provolone',d.provolone_count,d.provolone_kg,v.provolone_price_per_kg),
   ('parmesan',d.parmesan_count,d.parmesan_kg,v.parmesan_price_per_kg)
  ) as l(product,units,kg,price)
  where d.deleted_at is null and d.destination='customer' and d.dispatch_date between p_start and p_end and units>0
 ), totals as (
  select sum(kg*price) filter(where kg is not null and price is not null) as revenue,
   sum(kg) filter(where kg is not null and price is not null) as weight,
   sum(kg*price) filter(where product='provolone' and kg is not null and price is not null) as provo_revenue,
   sum(kg) filter(where product='provolone' and kg is not null and price is not null) as provo_weight,
   sum(kg*price) filter(where product='parmesan' and kg is not null and price is not null) as parme_revenue,
   sum(kg) filter(where product='parmesan' and kg is not null and price is not null) as parme_weight,
   count(*) filter(where kg is null or price is null) as pending
  from lines
 )
 select jsonb_build_object('average_price',round(revenue/nullif(weight,0),2)::text,
  'provolone_price',round(provo_revenue/nullif(provo_weight,0),2)::text,
  'parmesan_price',round(parme_revenue/nullif(parme_weight,0),2)::text,'pending_lines',pending::text) into result from totals;
 return result;
end;
$$;
revoke all on function public.commercial_dashboard_weighted_prices(date,date) from public,anon;
grant execute on function public.commercial_dashboard_weighted_prices(date,date) to authenticated;
notify pgrst,'reload schema';
commit;