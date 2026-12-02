-- Evolucion mensual de ventas de hormas. Incluye meses sin movimientos.
begin;
create function public.commercial_dashboard_monthly(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end
  or (extract(year from p_end)*12+extract(month from p_end))-(extract(year from p_start)*12+extract(month from p_start))>119 then
  raise exception 'Invalid period: maximum 120 months' using errcode='22023';
 end if;
 with months as (
  select generate_series(date_trunc('month',p_start::timestamp),date_trunc('month',p_end::timestamp),interval '1 month')::date as month
 ), sales as (
  select date_trunc('month',dispatch_date)::date as month,
   sum(provolone_count) as provo,sum(parmesan_count) as parme,
   case when sum(provolone_count)>0 and count(provolone_kg) filter(where provolone_count>0)=0 then null else coalesce(sum(provolone_kg) filter(where provolone_count>0),0) end as provo_kg,
   case when sum(parmesan_count)>0 and count(parmesan_kg) filter(where parmesan_count>0)=0 then null else coalesce(sum(parmesan_kg) filter(where parmesan_count>0),0) end as parme_kg,
   count(*) filter(where (provolone_count>0 and provolone_kg is null) or (parmesan_count>0 and parmesan_kg is null)) as pending,
   count(*) as records
  from public.dairy_dispatches where deleted_at is null and destination='customer'
   and dispatch_date between p_start and p_end and (provolone_count>0 or parmesan_count>0)
  group by date_trunc('month',dispatch_date)::date
 )
 select coalesce(jsonb_agg(jsonb_build_object('month',m.month::text,
  'provolone_count',coalesce(s.provo,0)::text,'parmesan_count',coalesce(s.parme,0)::text,
  'provolone_kg',case when s.records is null then '0' else s.provo_kg::text end,
  'parmesan_kg',case when s.records is null then '0' else s.parme_kg::text end,
  'total_kg',case when s.records is null then '0' else (s.provo_kg+s.parme_kg)::text end,
  'pending_weights',coalesce(s.pending,0)::text,'dispatches',coalesce(s.records,0)::text
 ) order by m.month),'[]'::jsonb) into result from months m left join sales s using(month);
 return result;
end;
$$;
revoke all on function public.commercial_dashboard_monthly(date,date) from public,anon;
grant execute on function public.commercial_dashboard_monthly(date,date) to authenticated;

-- Ranking: venta normal de hormas, precios historicos y datos pendientes explicitos.
create function public.commercial_dashboard_customers(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end then raise exception 'Invalid period' using errcode='22023'; end if;
 with customers as (
  select d.customer_id,c.name,
   case when count(d.provolone_kg) filter(where d.provolone_count>0)+count(d.parmesan_kg) filter(where d.parmesan_count>0)=0 then null
    else coalesce(sum(d.provolone_kg) filter(where d.provolone_count>0),0)+coalesce(sum(d.parmesan_kg) filter(where d.parmesan_count>0),0) end as kg,
   case when count(*) filter(where (d.provolone_count>0 and d.provolone_kg is not null and v.provolone_price_per_kg is not null)
     or (d.parmesan_count>0 and d.parmesan_kg is not null and v.parmesan_price_per_kg is not null))=0 then null
    else sum(case when d.provolone_count>0 and d.provolone_kg is not null and v.provolone_price_per_kg is not null then round(d.provolone_kg*v.provolone_price_per_kg,2) else 0 end+
     case when d.parmesan_count>0 and d.parmesan_kg is not null and v.parmesan_price_per_kg is not null then round(d.parmesan_kg*v.parmesan_price_per_kg,2) else 0 end) end as amount,
   count(*) filter(where (d.provolone_count>0 and d.provolone_kg is null) or (d.parmesan_count>0 and d.parmesan_kg is null)) as pending_weights,
   count(*) filter(where (d.provolone_count>0 and (d.provolone_kg is null or v.provolone_price_per_kg is null))
    or (d.parmesan_count>0 and (d.parmesan_kg is null or v.parmesan_price_per_kg is null))) as pending_values
  from public.dairy_dispatches d join public.dairy_customers c on c.id=d.customer_id
   left join public.dairy_dispatch_valuations v on v.dispatch_id=d.id
  where d.deleted_at is null and d.destination='customer' and d.dispatch_date between p_start and p_end
   and (d.provolone_count>0 or d.parmesan_count>0)
  group by d.customer_id,c.name
 )
 select coalesce(jsonb_agg(jsonb_build_object('customer_id',customer_id,'name',name,'kg',kg::text,'amount',amount::text,
  'pending_weights',pending_weights::text,'pending_values',pending_values::text) order by name,customer_id),'[]'::jsonb) into result from customers;
 return result;
end;
$$;
revoke all on function public.commercial_dashboard_customers(date,date) from public,anon;
grant execute on function public.commercial_dashboard_customers(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
