-- La serie semanal termina en el despacho mas reciente del periodo seleccionado.
-- Incluye salidas internas; no modifica la serie mensual de ventas ni sus importes.
begin;
create or replace function public.commercial_dashboard_weekly_dispatches(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; last_dispatch date;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end
 or (extract(year from p_end)*12+extract(month from p_end))-(extract(year from p_start)*12+extract(month from p_start))>119 then
  raise exception 'Invalid period: maximum 120 months' using errcode='22023';
 end if;
 select max(dispatch_date) into last_dispatch from public.dairy_dispatches
 where deleted_at is null and dispatch_date between p_start and p_end;
 if last_dispatch is null then return '[]'::jsonb; end if;
 with weeks as (
  select generate_series(date_trunc('week',p_start::timestamp),date_trunc('week',last_dispatch::timestamp),interval '1 week')::date as week_start
 ), totals as (
  select date_trunc('week',dispatch_date::timestamp)::date as week_start,
   sum(provolone_count) as provo,sum(parmesan_count) as parme
  from public.dairy_dispatches where deleted_at is null and dispatch_date between p_start and p_end
  group by date_trunc('week',dispatch_date::timestamp)::date
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'week_start',w.week_start::text,'period_start',greatest(w.week_start,p_start)::text,
  'period_end',least(w.week_start+6,last_dispatch)::text,
  'provolone_count',coalesce(t.provo,0)::text,'parmesan_count',coalesce(t.parme,0)::text
 ) order by w.week_start),'[]'::jsonb) into result from weeks w left join totals t using(week_start);
 return result;
end;
$$;
revoke all on function public.commercial_dashboard_weekly_dispatches(date,date) from public,anon;
grant execute on function public.commercial_dashboard_weekly_dispatches(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
