-- Historico de cantidades y kg disponible a quienes consultan Despachos. Sin importes.
begin;
create or replace function public.commercial_dashboard_weekly_all_dispatches() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; first_dispatch date; last_dispatch date;
begin
 if not private.has_access('dispatches.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 select min(dispatch_date),max(dispatch_date) into first_dispatch,last_dispatch
 from public.dairy_dispatches where deleted_at is null;
 if last_dispatch is null then return '[]'::jsonb; end if;
 with weeks as (
  select generate_series(date_trunc('week',first_dispatch::timestamp),date_trunc('week',last_dispatch::timestamp),interval '1 week')::date as week_start
 ), totals as (
  select date_trunc('week',dispatch_date::timestamp)::date as week_start,
   sum(provolone_count) as provo,sum(parmesan_count) as parme,
   case when sum(provolone_count)>0 and count(provolone_kg) filter(where provolone_count>0)=0 then null else coalesce(sum(provolone_kg) filter(where provolone_count>0),0) end as provo_kg,
   case when sum(parmesan_count)>0 and count(parmesan_kg) filter(where parmesan_count>0)=0 then null else coalesce(sum(parmesan_kg) filter(where parmesan_count>0),0) end as parme_kg,
   count(*) filter(where (provolone_count>0 and provolone_kg is null) or (parmesan_count>0 and parmesan_kg is null)) as pending,
   count(*) as records
  from public.dairy_dispatches where deleted_at is null
  group by date_trunc('week',dispatch_date::timestamp)::date
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'week_start',w.week_start::text,'period_start',greatest(w.week_start,first_dispatch)::text,
  'period_end',least(w.week_start+6,last_dispatch)::text,
  'provolone_count',coalesce(t.provo,0)::text,'parmesan_count',coalesce(t.parme,0)::text,
  'provolone_kg',case when t.records is null then '0' else t.provo_kg::text end,
  'parmesan_kg',case when t.records is null then '0' else t.parme_kg::text end,
  'total_kg',case when t.records is null then '0' else (t.provo_kg+t.parme_kg)::text end,
  'pending_weights',coalesce(t.pending,0)::text
 ) order by w.week_start),'[]'::jsonb) into result from weeks w left join totals t using(week_start);
 return result;
end;
$$;
create or replace function public.commercial_dashboard_monthly_all_dispatches() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; first_dispatch date; last_dispatch date;
begin
 if not private.has_access('dispatches.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 select min(dispatch_date),max(dispatch_date) into first_dispatch,last_dispatch from public.dairy_dispatches where deleted_at is null;
 if last_dispatch is null then return '[]'::jsonb; end if;
 with months as (
  select generate_series(date_trunc('month',first_dispatch::timestamp),date_trunc('month',last_dispatch::timestamp),interval '1 month')::date as month
 ), sales as (
  select date_trunc('month',dispatch_date)::date as month,
   sum(provolone_count) as provo,sum(parmesan_count) as parme,
   case when sum(provolone_count)>0 and count(provolone_kg) filter(where provolone_count>0)=0 then null else coalesce(sum(provolone_kg) filter(where provolone_count>0),0) end as provo_kg,
   case when sum(parmesan_count)>0 and count(parmesan_kg) filter(where parmesan_count>0)=0 then null else coalesce(sum(parmesan_kg) filter(where parmesan_count>0),0) end as parme_kg,
   count(*) filter(where (provolone_count>0 and provolone_kg is null) or (parmesan_count>0 and parmesan_kg is null)) as pending,
   count(*) as records
  from public.dairy_dispatches where deleted_at is null
   and (provolone_count>0 or parmesan_count>0)
  group by date_trunc('month',dispatch_date)::date
 )
 select coalesce(jsonb_agg(jsonb_build_object('month',m.month::text,'period_start',greatest(m.month,first_dispatch)::text,'period_end',least((m.month+interval '1 month - 1 day')::date,last_dispatch)::text,
  'provolone_count',coalesce(s.provo,0)::text,'parmesan_count',coalesce(s.parme,0)::text,
  'provolone_kg',case when s.records is null then '0' else s.provo_kg::text end,
  'parmesan_kg',case when s.records is null then '0' else s.parme_kg::text end,
  'total_kg',case when s.records is null then '0' else (s.provo_kg+s.parme_kg)::text end,
  'pending_weights',coalesce(s.pending,0)::text,'dispatches',coalesce(s.records,0)::text
 ) order by m.month),'[]'::jsonb) into result from months m left join sales s using(month);
 return result;
end;
$$;
notify pgrst,'reload schema';
commit;
