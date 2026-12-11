-- Produccion consulta stock de queseria; ajustes y conteo siguen exclusivos de admin.
begin;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'dispatches.edit' then p.roles && array['admin','logistica','produccion']::text[]
    when 'dispatches.read' then p.roles && array['admin','logistica','produccion']::text[]
    when 'dispatches.deliver' then p.roles && array['admin','logistica']::text[]
    when 'dispatches.create' then p.roles && array['admin','produccion']::text[]
    when 'dairy_stock.read' then p.roles && array['admin','produccion']::text[]
    when 'production.edit' then p.roles && array['admin','produccion']::text[]
    when 'staff.access' then true
    when 'costs.manage' then p.roles @> array['admin']::text[]
    when 'users.manage' then p.roles @> array['admin']::text[]
    when 'production.manage' then p.roles @> array['admin']::text[]
    when 'dairy_customers.manage' then p.roles @> array['admin']::text[]
    when 'catalog.manage' then p.roles @> array['admin']::text[]
    when 'customers.manage' then p.roles @> array['admin']::text[]
    when 'seller_clients.read' then p.roles && array['admin','reparto','cobranzas']::text[]
    when 'seller_clients.manage' then p.roles && array['admin','reparto']::text[]
    when 'stock.manage' then p.roles @> array['admin']::text[]
    when 'stock.read' then p.roles && array['admin','reparto']::text[]
    when 'collections.manage' then p.roles && array['admin','cobranzas']::text[]
    else false end);
$$;
create or replace function public.get_dairy_stock(p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare opening public.dairy_stock_opening; result jsonb; today date:=(now() at time zone 'America/Montevideo')::date;
begin
 if not private.has_access('dairy_stock.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into opening from public.dairy_stock_opening;
 with completed_dispatches as (
  select dispatch_date from public.dairy_dispatches where deleted_at is null
  group by dispatch_date having bool_and(delivered)
 ), dispatch_cutoff as (
  select bool_and(d.after_count is true) as all_after,bool_and(d.after_count is false) as all_before
  from (
   select source_id from public.dairy_stock_movements where source_type='dispatch' and effective_date=opening.count_date
   group by source_id having sum(provolone_delta)<>0 or sum(parmesan_delta)<>0
  ) m left join public.dairy_stock_cutoff_decisions d on d.source_type='dispatch' and d.source_id=m.source_id
 ), relevant as (
  select m.*,d.after_count,case
   when opening.count_date is null then 'uninitialized'
   when m.source_type='dispatch' and not exists(select 1 from completed_dispatches c where c.dispatch_date=m.effective_date) then 'undelivered'
   when m.effective_date>today then 'future'
   when m.effective_date<opening.count_date then 'before'
   when m.source_type='dispatch' and m.effective_date=opening.count_date then
    case when (select all_after from dispatch_cutoff) then 'included' when (select all_before from dispatch_cutoff) then 'before' else 'pending' end
   when m.effective_date>opening.count_date or m.source_type='manual' or d.after_count then 'included'
   when d.after_count=false then 'before' else 'pending' end as inclusion,
   p.name as actor_name,
   case when m.source_type='dispatch' then coalesce(s.customer_name,case s.destination when 'portioning' then 'Fraccionamiento' when 'consumption' then 'Consumo' when 'melting' then 'Fundición' else s.destination end) end as destination
  from public.dairy_stock_movements m
  left join public.dairy_stock_cutoff_decisions d on d.source_type=m.source_type and d.source_id=m.source_id
  left join public.staff_profiles p on p.id=m.actor_id
  left join public.dairy_dispatches s on m.source_type='dispatch' and s.id=m.source_id
 ), totals as (
  select coalesce(sum(provolone_delta) filter(where inclusion='included'),0) as provo,
   coalesce(sum(parmesan_delta) filter(where inclusion='included'),0) as parme from relevant
 ), cutoff_rows as (
  select m.source_type,m.source_id,max(m.id) as last_id,sum(m.provolone_delta)::text as provolone_delta,sum(m.parmesan_delta)::text as parmesan_delta,
   d.after_count,coalesce(d.version,0) as version,max(m.destination) as destination
  from relevant m left join public.dairy_stock_cutoff_decisions d on d.source_type=m.source_type and d.source_id=m.source_id
  where m.effective_date=opening.count_date and m.source_type<>'manual'
  group by m.source_type,m.source_id,d.after_count,d.version
  having sum(m.provolone_delta)<>0 or sum(m.parmesan_delta)<>0
 ), cutoff as (
  select * from cutoff_rows where source_type<>'dispatch'
  union all
  select 'dispatch',min(source_id::text)::uuid,max(last_id),sum(provolone_delta::bigint)::text,sum(parmesan_delta::bigint)::text,
   case when bool_and(after_count is true) then true when bool_and(after_count is false) then false else null end,
   sum(version)::integer,null::text from cutoff_rows where source_type='dispatch'
  having count(*)>0
 ), visible_movements as (
  select id,effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_name,destination,inclusion,created_at
  from relevant where source_type='manual'
  union all
  select id,effective_date,source_type,source_id,source_version,'entry',provo,parme,reason,actor_name,destination,inclusion,created_at from (
   select distinct on(source_id) id,effective_date,source_type,source_id,source_version,
    sum(provolone_delta) over(partition by source_id)::bigint as provo,
    sum(parmesan_delta) over(partition by source_id)::bigint as parme,
    reason,actor_name,destination,inclusion,created_at
   from relevant where source_type='production' order by source_id,id desc
  ) production_rows
  union all
  select max(id),effective_date,'dispatch',case when effective_date=opening.count_date then (select source_id from cutoff where source_type='dispatch') else min(source_id::text)::uuid end,max(source_version),'entry',sum(provolone_delta)::bigint,sum(parmesan_delta)::bigint,
   'Despacho completo entregado',
   (array_agg(actor_name order by id desc))[1],null::text,
   case when bool_or(inclusion='pending') then 'pending' when bool_or(inclusion='future') then 'future'
    when bool_or(inclusion='included') then 'included' else 'before' end,max(created_at)
  from relevant where source_type='dispatch' and effective_date in (select dispatch_date from completed_dispatches)
  group by effective_date having sum(provolone_delta)<>0 or sum(parmesan_delta)<>0
 ), changes as (
  select source_type,source_id,source_version,max(id) as last_id,
   (array_agg(actor_name order by id desc))[1] as actor_name,max(created_at) as changed_at,
   (array_agg(destination order by id desc))[1] as destination,
   (array_agg(effective_date order by id desc))[1] as effective_date,
   (case when source_type='dispatch' then -1 else 1 end)*coalesce(-sum(provolone_delta) filter(where leg='reversal'),0) as old_provolone,
   (case when source_type='dispatch' then -1 else 1 end)*coalesce(sum(provolone_delta) filter(where leg='entry'),0) as new_provolone,
   (case when source_type='dispatch' then -1 else 1 end)*coalesce(-sum(parmesan_delta) filter(where leg='reversal'),0) as old_parmesan,
   (case when source_type='dispatch' then -1 else 1 end)*coalesce(sum(parmesan_delta) filter(where leg='entry'),0) as new_parmesan
  from relevant where source_type in ('production','dispatch')
  group by source_type,source_id,source_version having bool_or(leg='reversal')
 ), page as (
  select id::text,effective_date,source_type,source_id,source_version,leg,provolone_delta::text,parmesan_delta::text,reason,actor_name,destination,inclusion,created_at,
   coalesce((select jsonb_agg(to_jsonb(c) order by c.last_id) from changes c where c.source_type=visible_movements.source_type and (case when c.source_type='dispatch' then c.effective_date=visible_movements.effective_date else c.source_id=visible_movements.source_id end)),'[]'::jsonb) as corrections
  from visible_movements where opening.count_date is not null and effective_date>=opening.count_date and (p_before is null or id<p_before)
  order by visible_movements.id desc limit 50
 )
 select jsonb_build_object('opening',case when opening.count_date is null then null else jsonb_build_object('date',opening.count_date,'provolone',opening.provolone_count,'parmesan',opening.parmesan_count) end,
  'provolone',case when opening.count_date is null then null else (opening.provolone_count+t.provo)::text end,
  'parmesan',case when opening.count_date is null then null else (opening.parmesan_count+t.parme)::text end,
  'pending_count',(select count(*) from cutoff where after_count is null),
  'cutoff',coalesce((select jsonb_agg(to_jsonb(c) order by last_id desc) from cutoff c),'[]'::jsonb),
  'movements',coalesce((select jsonb_agg(to_jsonb(p) order by p.id::bigint desc) from page p),'[]'::jsonb)
 ) into result from totals t;
 return result;
end;
$$;
notify pgrst,'reload schema';
commit;
