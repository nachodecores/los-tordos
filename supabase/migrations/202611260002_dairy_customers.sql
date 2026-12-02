-- Clientes de queseria y precios UYU exclusivos de administracion.
-- No crea despachos, movimientos de stock ni importes de ventas.
begin;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
  select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'dairy_customers.manage' then p.roles @> array['admin']::text[]
    when 'production.manage' then p.roles @> array['admin']::text[]
    when 'stock.manage' then p.roles @> array['admin']::text[]
    when 'stock.read' then p.roles && array['admin','reparto']::text[]
    when 'staff.access' then true
    when 'users.manage' then p.roles @> array['admin']::text[]
    when 'catalog.manage' then p.roles @> array['admin']::text[]
    when 'customers.manage' then p.roles @> array['admin']::text[]
    when 'deliveries.manage' then p.roles @> array['admin']::text[]
    when 'deliveries.operate' then p.roles && array['admin','reparto']::text[]
    when 'collections.manage' then p.roles && array['admin','cobranzas']::text[]
    else false end
 );
$$;
revoke all on function private.has_access(text) from public,anon;
grant execute on function private.has_access(text) to authenticated;

create table public.dairy_customers (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 160),
 active boolean not null default true,
 version integer not null default 1 check(version>0),
 created_by uuid not null references public.staff_profiles(id) on delete restrict,
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index dairy_customers_name_idx on public.dairy_customers(name,id);
-- Separados para poder compartir la lista operativa sin compartir precios.
create table public.dairy_customer_prices (
 customer_id uuid primary key references public.dairy_customers(id) on delete restrict,
 provolone_price_per_kg numeric(12,2) check(provolone_price_per_kg>0 and provolone_price_per_kg<10000000000),
 parmesan_price_per_kg numeric(12,2) check(parmesan_price_per_kg>0 and parmesan_price_per_kg<10000000000),
 portion_price_per_package numeric(12,2) check(portion_price_per_package>0 and portion_price_per_package<10000000000),
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 updated_at timestamptz not null default now()
);
alter table public.dairy_customers enable row level security;
alter table public.dairy_customer_prices enable row level security;
revoke all on public.dairy_customers,public.dairy_customer_prices from public,anon,authenticated;
grant select on public.dairy_customers,public.dairy_customer_prices to authenticated;
create policy dairy_customers_admin_read on public.dairy_customers for select to authenticated
 using ((select private.has_access('dairy_customers.manage')));
create policy dairy_prices_admin_read on public.dairy_customer_prices for select to authenticated
 using ((select private.has_access('dairy_customers.manage')));

-- Importes como texto decimal exacto; la vista respeta RLS de ambas tablas.
create view public.dairy_customer_profiles with (security_invoker=true) as
 select c.id,c.name,c.active,c.version,
  p.provolone_price_per_kg::text as provolone_price_per_kg,
  p.parmesan_price_per_kg::text as parmesan_price_per_kg,
  p.portion_price_per_package::text as portion_price_per_package
 from public.dairy_customers c join public.dairy_customer_prices p on p.customer_id=c.id;
revoke all on public.dairy_customer_profiles from public,anon,authenticated;
grant select on public.dairy_customer_profiles to authenticated;

create function public.save_dairy_customer(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_customers; previous_prices public.dairy_customer_prices;
 result public.dairy_customers; result_prices public.dairy_customer_prices;
 field_name text; price_text text;
begin
 if not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['name','active','provolone_price_per_kg','parmesan_price_per_kg','portion_price_per_package']::text[] <> '{}'::jsonb
  or jsonb_typeof(p_data->'name') is distinct from 'string'
  or length(trim(p_data->>'name')) not between 1 and 160
  or jsonb_typeof(p_data->'active') is distinct from 'boolean' then
  raise exception 'Invalid customer fields' using errcode='22023';
 end if;
 foreach field_name in array array['provolone_price_per_kg','parmesan_price_per_kg','portion_price_per_package']::text[] loop
  price_text:=p_data->>field_name;
  if price_text is not null then
   if price_text !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then raise exception 'Invalid price' using errcode='22023'; end if;
   if price_text::numeric<=0 then raise exception 'Positive price required' using errcode='22023'; end if;
  end if;
 end loop;
 if p_id is null then
  insert into public.dairy_customers(name,active,created_by,updated_by)
   values(trim(p_data->>'name'),(p_data->>'active')::boolean,auth.uid(),auth.uid()) returning * into result;
 else
  select * into previous from public.dairy_customers where id=p_id for update;
  if not found then raise exception 'Customer not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  select * into previous_prices from public.dairy_customer_prices where customer_id=p_id;
  update public.dairy_customers set name=trim(p_data->>'name'),active=(p_data->>'active')::boolean,
   updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 insert into public.dairy_customer_prices(customer_id,provolone_price_per_kg,parmesan_price_per_kg,portion_price_per_package,updated_by)
 values(result.id,(p_data->>'provolone_price_per_kg')::numeric,(p_data->>'parmesan_price_per_kg')::numeric,(p_data->>'portion_price_per_package')::numeric,auth.uid())
 on conflict(customer_id) do update set provolone_price_per_kg=excluded.provolone_price_per_kg,
  parmesan_price_per_kg=excluded.parmesan_price_per_kg,portion_price_per_package=excluded.portion_price_per_package,
  updated_by=auth.uid(),updated_at=now() returning * into result_prices;
 insert into public.access_audit(actor_id,action,details)
 values(auth.uid(),case when p_id is null then 'dairy_customer.created' else 'dairy_customer.updated' end,
  jsonb_build_object('customer_id',result.id,
   'before',case when p_id is null then null else to_jsonb(previous) end,
   'before_prices',case when p_id is null then null else to_jsonb(previous_prices) end,
   'after',to_jsonb(result),'after_prices',to_jsonb(result_prices)));
 return result.id;
end;
$$;
revoke all on function public.save_dairy_customer(uuid,integer,jsonb) from public,anon;
grant execute on function public.save_dairy_customer(uuid,integer,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
