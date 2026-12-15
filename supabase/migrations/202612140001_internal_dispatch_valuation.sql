-- Valoracion retroactiva de consumos, fraccionamiento y Clientes particulares.
-- Revalora importes; no toca cantidades, entregas ni el libro de stock.
begin;
lock table public.dairy_customers,public.dairy_customer_prices,public.dairy_dispatches,public.dairy_dispatch_valuations in share row exclusive mode;

-- Identidad estable: renombrar el cliente no cambia su regla financiera.
create table private.dairy_customer_pricing (
 customer_id uuid primary key references public.dairy_customers(id) on delete restrict,
 kind text not null check(kind in ('retail','consumption','portioning'))
);
alter table private.dairy_customer_pricing enable row level security;
revoke all on private.dairy_customer_pricing from public,anon,authenticated;
insert into private.dairy_customer_pricing(customer_id,kind)
 select id,case lower(regexp_replace(trim(name),'\s+',' ','g'))
 when 'clientes particulares' then 'retail' when 'consumo' then 'consumption' else 'portioning' end
 from public.dairy_customers where lower(regexp_replace(trim(name),'\s+',' ','g')) in ('clientes particulares','consumo','fraccionamiento');

create function private.register_special_dairy_customer() returns trigger
language plpgsql security definer set search_path='' as $$
declare kind text;
begin
 kind:=case lower(regexp_replace(trim(new.name),'\s+',' ','g'))
  when 'clientes particulares' then 'retail' when 'consumo' then 'consumption' when 'fraccionamiento' then 'portioning' end;
 if kind is not null then insert into private.dairy_customer_pricing values(new.id,kind) on conflict do nothing; end if;
 return new;
end;
$$;
revoke all on function private.register_special_dairy_customer() from public,anon,authenticated;
create trigger register_special_dairy_customer after insert on public.dairy_customers
 for each row execute function private.register_special_dairy_customer();

insert into public.access_audit(action,details)
 select 'dairy_customer.retail_prices_applied',jsonb_build_object('customer_id',p.customer_id,'previous',to_jsonb(p),'provolone',400,'parmesan',420)
 from public.dairy_customer_prices p join private.dairy_customer_pricing r using(customer_id) where r.kind='retail';
update public.dairy_customer_prices p set provolone_price_per_kg=400,parmesan_price_per_kg=420,updated_at=now()
 from private.dairy_customer_pricing r where r.customer_id=p.customer_id and r.kind='retail';
update public.dairy_customers c set version=version+1,updated_at=now()
 from private.dairy_customer_pricing r where r.customer_id=c.id and r.kind='retail';

alter table public.dairy_dispatch_valuations add column pricing_basis text not null default 'customer'
 check(pricing_basis in ('customer','retail','consumption','portioning'));

create function private.dispatch_pricing_basis(p_destination text,p_customer uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when p_destination in ('consumption','portioning') then p_destination
  when p_destination='customer' then coalesce((select kind from private.dairy_customer_pricing where customer_id=p_customer),'customer')
  else 'customer' end;
$$;
revoke all on function private.dispatch_pricing_basis(text,uuid) from public,anon,authenticated;

create function private.value_special_dispatch() returns trigger
language plpgsql security definer set search_path='' as $$
declare d public.dairy_dispatches; basis text; same_basis boolean:=false;
begin
 select * into d from public.dairy_dispatches where id=new.dispatch_id;
 basis:=private.dispatch_pricing_basis(d.destination,d.customer_id);
 if tg_op='UPDATE' then same_basis:=old.pricing_basis=basis; end if;
 new.pricing_basis:=basis;
 if basis='customer' then return new; end if;
 if basis='retail' then
  select coalesce(provolone_price_per_kg,400),coalesce(parmesan_price_per_kg,420)
   into new.provolone_price_per_kg,new.parmesan_price_per_kg from public.dairy_customer_prices where customer_id=d.customer_id;
  new.provolone_price_per_kg:=coalesce(new.provolone_price_per_kg,400);
  new.parmesan_price_per_kg:=coalesce(new.parmesan_price_per_kg,420);
 else
  select min(p.provolone_price_per_kg),min(p.parmesan_price_per_kg)
   into new.provolone_price_per_kg,new.parmesan_price_per_kg
   from public.dairy_customer_prices p where not exists(select 1 from private.dairy_customer_pricing r where r.customer_id=p.customer_id);
 end if;
 -- Conserva la foto de precios ya asignada; completar un precio faltante sigue permitido.
 if same_basis then
  new.provolone_price_per_kg:=coalesce(old.provolone_price_per_kg,new.provolone_price_per_kg);
  new.parmesan_price_per_kg:=coalesce(old.parmesan_price_per_kg,new.parmesan_price_per_kg);
 end if;
 new.valuation_status:=case when (d.provolone_count>0 and (d.provolone_kg is null or new.provolone_price_per_kg is null))
  or (d.parmesan_count>0 and (d.parmesan_kg is null or new.parmesan_price_per_kg is null))
  or (d.portion_count>0 and new.portion_price_per_package is null) then 'pending' else 'valued' end;
 new.estimated_total:=case when new.valuation_status='pending' then null else
  case when d.provolone_count>0 then round(d.provolone_kg*new.provolone_price_per_kg,2) else 0 end+
  case when d.parmesan_count>0 then round(d.parmesan_kg*new.parmesan_price_per_kg,2) else 0 end+
  case when d.portion_count>0 then round(d.portion_count*new.portion_price_per_package,2) else 0 end end;
 return new;
end;
$$;
revoke all on function private.value_special_dispatch() from public,anon,authenticated;
create trigger value_special_dispatch before insert or update on public.dairy_dispatch_valuations
 for each row execute function private.value_special_dispatch();

-- Auditoria financiera: incluye la valoracion anterior y la aplicada en el retroactivo.
create function private.audit_special_dispatch_value() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.pricing_basis<>'customer' and (tg_op='INSERT' or to_jsonb(old) is distinct from to_jsonb(new)) then
  insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_dispatch.special_valuation',
   jsonb_build_object('dispatch_id',new.dispatch_id,'previous',case when tg_op='UPDATE' then to_jsonb(old) end,'next',to_jsonb(new)));
 end if;
 return new;
end;
$$;
revoke all on function private.audit_special_dispatch_value() from public,anon,authenticated;
create trigger audit_special_dispatch_value after insert or update on public.dairy_dispatch_valuations
 for each row execute function private.audit_special_dispatch_value();

-- Solo las valoraciones de destinos especiales; los despachos normales quedan intactos.
update public.dairy_dispatch_valuations v set updated_at=now()
 from public.dairy_dispatches d where d.id=v.dispatch_id and d.deleted_at is null
 and private.dispatch_pricing_basis(d.destination,d.customer_id)<>'customer';

-- Una sola fuente para ingresos, promedios y consumo imputado a Otros costos.
create view private.dairy_income_lines as
 select d.id as dispatch_id,d.dispatch_date,v.pricing_basis,
 case v.pricing_basis when 'consumption' then 'internal:consumption' when 'portioning' then 'internal:portioning' else d.customer_id::text end as report_id,
 case v.pricing_basis when 'consumption' then 'Consumo' when 'portioning' then 'Fraccionamiento' else coalesce(c.name,d.customer_name) end as name,
 l.product,l.kg,l.price,
 case when l.kg is not null and l.price is not null then round(l.kg*l.price,2) end as amount
 from public.dairy_dispatches d join public.dairy_dispatch_valuations v on v.dispatch_id=d.id
 left join public.dairy_customers c on c.id=d.customer_id
 cross join lateral(values ('provolone',d.provolone_count,d.provolone_kg,v.provolone_price_per_kg),
 ('parmesan',d.parmesan_count,d.parmesan_kg,v.parmesan_price_per_kg)) l(product,units,kg,price)
 where d.deleted_at is null and l.units>0 and (d.destination='customer' or v.pricing_basis in ('consumption','portioning'));
revoke all on private.dairy_income_lines from public,anon,authenticated;

create or replace function public.commercial_dashboard_customers(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end then raise exception 'Invalid period' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.name,r.customer_id),'[]'::jsonb) into result from (
  select report_id as customer_id,name,sum(kg)::text as kg,sum(amount)::text as amount,
   (count(*) filter(where kg is null))::text as pending_weights,
   (count(*) filter(where kg is null or price is null))::text as pending_values
  from private.dairy_income_lines where dispatch_date between p_start and p_end group by report_id,name
 ) r;
 return result;
end;
$$;

create or replace function public.commercial_dashboard_weighted_prices(p_start date,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('production.manage') or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_start is null or p_end is null or p_start>p_end then raise exception 'Invalid period' using errcode='22023'; end if;
 select jsonb_build_object(
  'average_price',round(sum(amount)/nullif(sum(kg) filter(where amount is not null),0),2)::text,
  'provolone_price',round(sum(amount) filter(where product='provolone')/nullif(sum(kg) filter(where product='provolone' and amount is not null),0),2)::text,
  'parmesan_price',round(sum(amount) filter(where product='parmesan')/nullif(sum(kg) filter(where product='parmesan' and amount is not null),0),2)::text,
  'pending_lines',(count(*) filter(where amount is null))::text
 ) into result from private.dairy_income_lines where dispatch_date between p_start and p_end;
 return result;
end;
$$;

create function private.month_consumption(p_month date) returns table(amount numeric,pending bigint,basis jsonb)
language sql stable security definer set search_path='' as $$
 select coalesce(sum(amount),0),count(*) filter(where amount is null),
  coalesce(jsonb_agg(jsonb_build_array(dispatch_id,product,kg,price,amount) order by dispatch_id,product),'[]'::jsonb)
 from private.dairy_income_lines where pricing_basis='consumption' and dispatch_date>=p_month and dispatch_date<p_month+interval '1 month';
$$;
revoke all on function private.month_consumption(date) from public,anon,authenticated;

-- Reutiliza el calculo de costos vigente; el importe manual de Otros sigue siendo su base.
alter function private.month_cost_rows(date) rename to month_cost_rows_before_consumption;
create function private.month_cost_rows(p_month date)
returns table(key text,label text,kind text,sort_order integer,amount text,suggested_amount text,rate text,quantity text,
 manual boolean,validated boolean,validated_at timestamptz,validated_by_name text,version integer,fingerprint text)
language sql stable security definer set search_path='' as $$
 with rows as(select * from private.month_cost_rows_before_consumption(p_month)), consumption as(select * from private.month_consumption(p_month)), computed as (
  select r.*,case when r.key='other' then md5(jsonb_build_array(r.fingerprint,c.basis)::text) else r.fingerprint end as next_fingerprint,
   case when r.key='other' then (r.amount::numeric+c.amount)::text else r.amount end as next_amount,
   case when r.key='other' then (r.suggested_amount::numeric+c.amount)::text else r.suggested_amount end as next_suggested,
   c.pending
  from rows r cross join consumption c
 )
 select r.key,r.label,r.kind,r.sort_order,r.next_amount,r.next_suggested,r.rate,r.quantity,r.manual,
  r.next_amount is not null and (r.key<>'other' or r.pending=0) and coalesce(e.validated_fingerprint=r.next_fingerprint,false),
  r.validated_at,r.validated_by_name,r.version,r.next_fingerprint
 from computed r left join public.monthly_cost_entries e on e.month=p_month and e.concept_key=r.key;
$$;
revoke all on function private.month_cost_rows(date),private.month_cost_rows_before_consumption(date) from public,anon,authenticated;

create or replace function public.get_monthly_costs(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; consumption record;
begin
 if not private.has_access('costs.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 then raise exception 'Invalid month' using errcode='22023'; end if;
 select * into consumption from private.month_consumption(p_month);
 select jsonb_build_object('month',p_month,'rows',coalesce(jsonb_agg(to_jsonb(r)||case when r.key='other' then
  jsonb_build_object('automatic_consumption',consumption.amount::text,'consumption_pending',consumption.pending::text) else '{}'::jsonb end order by r.sort_order),'[]'::jsonb),
  'total',coalesce(sum(r.amount::numeric),0)::text,'validated_count',count(*) filter(where r.validated),
  'concept_count',count(*),'missing_count',count(*) filter(where r.amount is null)+(case when consumption.pending>0 then 1 else 0 end)) into result from private.month_cost_rows(p_month) r;
 return result;
end;
$$;

-- Las definiciones compatibles de guardado se agregan a continuacion.
create or replace function public.save_monthly_cost(p_month date,p_key text,p_version integer,p_fingerprint text,p_override boolean,p_amount text,p_validate boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_row record; next_row record; previous public.monthly_cost_entries; next_amount numeric(16,2); consumption record;
begin
 if not private.has_access('costs.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 or p_key is null or p_override is null or p_validate is null then
  raise exception 'Invalid cost' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('monthly-cost:'||p_month::text||':'||p_key,0));
 select * into current_row from private.month_cost_rows(p_month) where key=p_key;
 if not found then raise exception 'Cost not found' using errcode='P0002'; end if;
 if p_version is distinct from current_row.version or p_fingerprint is distinct from current_row.fingerprint then
  raise exception 'Cost changed' using errcode='40001'; end if;
 select * into consumption from private.month_consumption(p_month);
 if p_key='other' and p_validate and consumption.pending>0 then raise exception 'Invalid cost: consumption pending' using errcode='22023'; end if;
 if p_override then
  if p_amount is null or p_amount !~ '^[0-9]{1,14}(\.[0-9]{1,2})?$' then raise exception 'Invalid amount' using errcode='22023'; end if;
  next_amount:=p_amount::numeric-case when p_key='other' then consumption.amount else 0 end;
  if next_amount<0 then raise exception 'Cost below automatic consumption' using errcode='22023'; end if;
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
create or replace function public.save_dairy_dispatch(p_id uuid,p_version integer,p_key uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_dispatches; result public.dairy_dispatches; incoming public.dairy_dispatches;
 customer public.dairy_customers; prices public.dairy_customer_prices; old_value public.dairy_dispatch_valuations;
 price_provo numeric; price_parme numeric; price_portion numeric; total numeric; valuation text;
 key_name text; raw text; request_hash text;
begin
 if not private.has_access('dispatches.edit') or (p_id is null and not private.has_access('dispatches.create')) then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['dispatch_date','destination','customer_id','provolone_count','provolone_kg','parmesan_count','parmesan_kg','portion_count','portion_kg']::text[] <> '{}'::jsonb
  or coalesce(p_data->>'dispatch_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  or coalesce(p_data->>'destination','') not in ('customer','melting','consumption','discard','portioning') then
  raise exception 'Invalid dispatch fields' using errcode='22023';
 end if;
 foreach key_name in array array['provolone_count','parmesan_count','portion_count']::text[] loop
  if coalesce(p_data->>key_name,'') !~ '^[0-9]{1,10}$' then raise exception 'Invalid count' using errcode='22023'; end if;
 end loop;
 foreach key_name in array array['provolone_kg','parmesan_kg','portion_kg']::text[] loop
  raw:=p_data->>key_name;
  if raw is not null and raw !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$' then raise exception 'Invalid weight' using errcode='22023'; end if;
 end loop;
 begin select * into incoming from jsonb_populate_record(null::public.dairy_dispatches,p_data);
 exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid date' using errcode='22023'; end;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||incoming.dispatch_date::text,0));
 request_hash:=encode(sha256(convert_to(p_data::text,'UTF8')),'hex');
 if p_id is null then
  if p_key is null then raise exception 'Request key required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dairy-dispatch:'||p_key::text,0));
  select * into previous from public.dairy_dispatches where request_key=p_key;
  if found then
   if previous.deleted_at is not null then raise exception 'Dispatch deleted' using errcode='P0002'; end if;
   if previous.created_by<>auth.uid() or previous.request_hash<>request_hash then raise exception 'Request key already used' using errcode='22023'; end if;
   return previous.id;
  end if;
 else
  select * into previous from public.dairy_dispatches where id=p_id for update;
  if not found or previous.deleted_at is not null then raise exception 'Dispatch not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  select * into old_value from public.dairy_dispatch_valuations where dispatch_id=p_id;
 end if;
 if incoming.destination='customer' then
  select * into customer from public.dairy_customers where id=incoming.customer_id for share;
  if not found then raise exception 'Customer not found' using errcode='22023'; end if;
  if p_id is not null and previous.customer_id=customer.id and previous.destination=incoming.destination then
   incoming.customer_name:=previous.customer_name;
   price_provo:=old_value.provolone_price_per_kg;price_parme:=old_value.parmesan_price_per_kg;price_portion:=old_value.portion_price_per_package;
  else
   incoming.customer_name:=customer.name;
   -- El precio normal no se aplica a ventas para fundicion.
   if incoming.destination='customer' then
    select * into prices from public.dairy_customer_prices where customer_id=customer.id for share;
    price_provo:=prices.provolone_price_per_kg;price_parme:=prices.parmesan_price_per_kg;price_portion:=prices.portion_price_per_package;
   end if;
  end if;
 else
  if incoming.customer_id is not null then raise exception 'Internal destination has no customer' using errcode='22023'; end if;
 end if;
 if p_id is null then
  insert into public.dairy_dispatches(request_key,request_hash,dispatch_date,destination,customer_id,customer_name,
   provolone_count,provolone_kg,parmesan_count,parmesan_kg,portion_count,portion_kg,created_by,updated_by)
  values(p_key,request_hash,incoming.dispatch_date,incoming.destination,incoming.customer_id,incoming.customer_name,
   incoming.provolone_count,incoming.provolone_kg,incoming.parmesan_count,incoming.parmesan_kg,incoming.portion_count,incoming.portion_kg,auth.uid(),auth.uid()) returning * into result;
 else
  update public.dairy_dispatches set dispatch_date=incoming.dispatch_date,destination=incoming.destination,
   customer_id=incoming.customer_id,customer_name=incoming.customer_name,provolone_count=incoming.provolone_count,
   provolone_kg=incoming.provolone_kg,parmesan_count=incoming.parmesan_count,parmesan_kg=incoming.parmesan_kg,
   portion_count=incoming.portion_count,portion_kg=incoming.portion_kg,version=version+1,updated_by=auth.uid(),updated_at=now()
  where id=p_id returning * into result;
 end if;
 if incoming.destination in ('consumption','discard','portioning') then valuation:='not_sale';total:=0;
 elsif incoming.destination='melting'
  or (result.provolone_count>0 and (price_provo is null or result.provolone_kg is null))
  or (result.parmesan_count>0 and (price_parme is null or result.parmesan_kg is null))
  or (result.portion_count>0 and price_portion is null) then valuation:='pending';total:=null;
 else valuation:='valued';total:=
  case when result.provolone_count>0 then round(result.provolone_kg*price_provo,2) else 0 end+
  case when result.parmesan_count>0 then round(result.parmesan_kg*price_parme,2) else 0 end+
  case when result.portion_count>0 then round(result.portion_count*price_portion,2) else 0 end;
 end if;
 insert into public.dairy_dispatch_valuations(dispatch_id,provolone_price_per_kg,parmesan_price_per_kg,portion_price_per_package,estimated_total,valuation_status)
 values(result.id,price_provo,price_parme,price_portion,total,valuation)
 on conflict(dispatch_id) do update set provolone_price_per_kg=excluded.provolone_price_per_kg,
  parmesan_price_per_kg=excluded.parmesan_price_per_kg,portion_price_per_package=excluded.portion_price_per_package,
  estimated_total=excluded.estimated_total,valuation_status=excluded.valuation_status,updated_at=now();
 -- El trigger financiero puede aplicar precios especiales; auditar el resultado real.
 select provolone_price_per_kg,parmesan_price_per_kg,portion_price_per_package,estimated_total,valuation_status
 into price_provo,price_parme,price_portion,total,valuation from public.dairy_dispatch_valuations where dispatch_id=result.id;
 insert into public.dairy_dispatch_events(dispatch_id,actor_id,before_data,after_data)
 values(result.id,auth.uid(),case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 -- Auditoria financiera separada del historial operativo.
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_dispatch.saved',jsonb_build_object(
  'dispatch_id',result.id,'previous_valuation',case when p_id is null then null else to_jsonb(old_value) end,
  'valuation',valuation,'estimated_total',total,'provolone_price_per_kg',price_provo,'parmesan_price_per_kg',price_parme,'portion_price_per_package',price_portion));
 return result.id;
end;
$$;
create or replace function public.commercial_dashboard(p_start date,p_end date) returns jsonb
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
  where d.deleted_at is null and d.destination in ('customer','consumption','portioning') and d.dispatch_date between p_start and p_end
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
create or replace function public.commercial_dashboard_monthly(p_start date,p_end date) returns jsonb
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
  from public.dairy_dispatches where deleted_at is null and destination in ('customer','consumption','portioning')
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
notify pgrst,'reload schema';
commit;
