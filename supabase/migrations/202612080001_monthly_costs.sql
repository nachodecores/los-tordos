-- Costos mensuales: valores sugeridos, correcciones y validaciones solo para administracion.
-- No modifica elaboraciones, despachos ni datos comerciales existentes.
begin;
create table public.cost_concepts (
 key text primary key,label text not null,kind text not null check(kind in ('milk','batches','dispatches','monthly','purchase')),
 sort_order integer not null unique
);
create table public.cost_rates (
 id uuid primary key default gen_random_uuid(),concept_key text not null references public.cost_concepts(key),
 effective_month date not null check(extract(day from effective_month)=1),
 amount numeric(16,2) not null check(amount>=0),unique(concept_key,effective_month)
);
create table public.monthly_cost_entries (
 month date not null check(extract(day from month)=1),concept_key text not null references public.cost_concepts(key),
 override_amount numeric(16,2) check(override_amount>=0),
 validated_fingerprint text,validated_at timestamptz,validated_by uuid references public.staff_profiles(id) on delete restrict,
 version integer not null default 1 check(version>0),updated_at timestamptz not null default now(),
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 primary key(month,concept_key),check((validated_fingerprint is null)=(validated_at is null)),
 check((validated_at is null)=(validated_by is null))
);
alter table public.cost_concepts enable row level security;
alter table public.cost_rates enable row level security;
alter table public.monthly_cost_entries enable row level security;
revoke all on public.cost_concepts,public.cost_rates,public.monthly_cost_entries from public,anon,authenticated;
insert into public.cost_concepts(key,label,kind,sort_order) values
 ('milk','Leche','milk',1),('assistant','Ayudante quesero (aportes incluidos)','monthly',2),
 ('cheesemaker','Maestra quesera (aportes incluidos)','batches',3),
 ('supplies','Insumos de elaboración, limpieza y desinfección','monthly',4),
 ('packaging','Envases, bolsas y etiquetas','monthly',5),('electricity','Electricidad','monthly',6),
 ('gas','Gas','monthly',7),('freight','Fletes','dispatches',8),('maintenance','Mantenimiento y reparaciones','monthly',9),
 ('rent','Alquiler','monthly',10),('administration','Contabilidad y administración','monthly',11),
 ('other','Otros gastos','monthly',12),('purchases','Compra de quesos a terceros','purchase',13);
-- Tarifas con vigencia mensual: agregar una tarifa futura no altera los meses anteriores.
insert into public.cost_rates(concept_key,effective_month,amount) values
 ('milk','0001-01-01',18),('assistant','0001-01-01',60000),('cheesemaker','0001-01-01',2500),
 ('supplies','0001-01-01',10000),('packaging','0001-01-01',2000),('electricity','0001-01-01',6000),
 ('gas','0001-01-01',4000),('freight','0001-01-01',8000),('maintenance','0001-01-01',6000),
 ('rent','0001-01-01',20000),('administration','0001-01-01',12000),('other','0001-01-01',10000);

create function private.month_cost_rows(p_month date)
returns table(key text,label text,kind text,sort_order integer,amount text,suggested_amount text,rate text,quantity text,
 manual boolean,validated boolean,validated_at timestamptz,validated_by_name text,version integer,fingerprint text)
language sql stable security definer set search_path='' as $$
 with production as (
  select coalesce(sum(milk_liters),0) as liters,count(*) as batches,
   coalesce(jsonb_agg(jsonb_build_array(id,elaboration_date,milk_liters) order by id),'[]'::jsonb) as milk_basis,
   coalesce(jsonb_agg(jsonb_build_array(id,elaboration_date) order by id),'[]'::jsonb) as batches_basis
  from public.production_batches where deleted_at is null and elaboration_date>=p_month and elaboration_date<(p_month+interval '1 month')
 ), dispatches as (
  select count(*) as batches,coalesce(jsonb_agg(dispatch_date order by dispatch_date),'[]'::jsonb) as basis
  from (select distinct dispatch_date from public.dairy_dispatches where deleted_at is null and dispatch_date>=p_month and dispatch_date<(p_month+interval '1 month')) dates
 ), base as (
  select c.*,r.amount as rate,e.override_amount,e.validated_fingerprint,e.validated_at,e.validated_by,e.version,
   case c.kind when 'milk' then p.liters when 'batches' then p.batches when 'dispatches' then d.batches else 1 end as quantity,
   case c.kind when 'milk' then p.milk_basis when 'batches' then p.batches_basis when 'dispatches' then d.basis else '[]'::jsonb end as basis
  from public.cost_concepts c cross join production p cross join dispatches d
  left join lateral (select amount from public.cost_rates where concept_key=c.key and effective_month<=p_month order by effective_month desc limit 1) r on true
  left join public.monthly_cost_entries e on e.month=p_month and e.concept_key=c.key
 ), computed as (
  select *,round(quantity*rate,2) as suggested,coalesce(override_amount,round(quantity*rate,2)) as actual,
   case when override_amount is not null then md5(jsonb_build_array('manual',override_amount)::text)
    else md5(jsonb_build_array(key,quantity,rate,basis)::text) end as current_fingerprint from base
 )
 select c.key,c.label,c.kind,c.sort_order,c.actual::text,c.suggested::text,c.rate::text,c.quantity::text,
  c.override_amount is not null,c.actual is not null and coalesce(c.validated_fingerprint=c.current_fingerprint,false),
  c.validated_at,p.name,coalesce(c.version,0),c.current_fingerprint
 from computed c left join public.staff_profiles p on p.id=c.validated_by order by c.sort_order;
$$;
revoke all on function private.month_cost_rows(date) from public,anon,authenticated;

create function public.get_monthly_costs(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('costs.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 then raise exception 'Invalid month' using errcode='22023'; end if;
 select jsonb_build_object('month',p_month,'rows',coalesce(jsonb_agg(to_jsonb(r) order by r.sort_order),'[]'::jsonb),
  'total',coalesce(sum(r.amount::numeric),0)::text,'validated_count',count(*) filter(where r.validated),
  'concept_count',count(*),'missing_count',count(*) filter(where r.amount is null)) into result from private.month_cost_rows(p_month) r;
 return result;
end;
$$;

create function public.save_monthly_cost(p_month date,p_key text,p_version integer,p_fingerprint text,p_override boolean,p_amount text,p_validate boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_row record; next_row record; previous public.monthly_cost_entries; next_amount numeric(16,2);
begin
 if not private.has_access('costs.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 or p_key is null or p_override is null or p_validate is null then
  raise exception 'Invalid cost' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('monthly-cost:'||p_month::text||':'||p_key,0));
 select * into current_row from private.month_cost_rows(p_month) where key=p_key;
 if not found then raise exception 'Cost not found' using errcode='P0002'; end if;
 if p_version is distinct from current_row.version or p_fingerprint is distinct from current_row.fingerprint then
  raise exception 'Cost changed' using errcode='40001'; end if;
 if p_override then
  if p_amount is null or p_amount !~ '^[0-9]{1,14}(\.[0-9]{1,2})?$' then raise exception 'Invalid amount' using errcode='22023'; end if;
  next_amount:=p_amount::numeric;
 end if;
 if p_validate and coalesce(next_amount,current_row.suggested_amount::numeric) is null then raise exception 'Amount required' using errcode='22023'; end if;
 select * into previous from public.monthly_cost_entries where month=p_month and concept_key=p_key;
 insert into public.monthly_cost_entries(month,concept_key,override_amount,updated_by)
  values(p_month,p_key,next_amount,auth.uid()) on conflict(month,concept_key) do update
  set override_amount=excluded.override_amount,validated_fingerprint=null,validated_at=null,validated_by=null,
   updated_by=auth.uid(),updated_at=now(),version=public.monthly_cost_entries.version+1;
 if p_validate then
  select * into next_row from private.month_cost_rows(p_month) where key=p_key;
  update public.monthly_cost_entries set validated_fingerprint=next_row.fingerprint,validated_at=now(),validated_by=auth.uid()
   where month=p_month and concept_key=p_key;
 end if;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'cost.updated',jsonb_build_object(
  'month',p_month,'concept',p_key,'previous',to_jsonb(previous),'override',next_amount,'validated',p_validate));
 return public.get_monthly_costs(p_month);
end;
$$;
revoke all on function public.get_monthly_costs(date),public.save_monthly_cost(date,text,integer,text,boolean,text,boolean) from public,anon;
grant execute on function public.get_monthly_costs(date),public.save_monthly_cost(date,text,integer,text,boolean,text,boolean) to authenticated;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'dispatches.edit' then p.roles && array['admin','logistica']::text[]
    when 'dispatches.read' then p.roles && array['admin','logistica']::text[]
    when 'dispatches.deliver' then p.roles && array['admin','logistica']::text[]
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

notify pgrst,'reload schema';
commit;
