-- Preparacion administrativa separada de los despachos confirmados.
-- No modifica pedidos historicos, stock, pesos ni valoraciones anteriores.
begin;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'dispatches.edit' then p.roles && array['admin','logistica','produccion']::text[]
    when 'dispatches.read' then p.roles && array['admin','logistica','produccion','cobranzas']::text[]
    when 'dispatches.deliver' then p.roles && array['admin','logistica']::text[]
    when 'dispatches.create' then p.roles @> array['admin']::text[]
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

create table private.dispatch_order_lists (
 dispatch_date date primary key,
 created_by uuid not null references public.staff_profiles(id),
 created_at timestamptz not null default now(),
 deleted_at timestamptz
);
create table private.dispatch_order_preparations (
 id uuid primary key default gen_random_uuid(),
 dispatch_date date not null references private.dispatch_order_lists(dispatch_date),
 customer_id uuid references public.dairy_customers(id),
 destination text not null default 'customer' check(destination in ('customer','melting','consumption','discard','portioning')),
 check((destination='customer')=(customer_id is not null)),
 customer_name text not null,
 data jsonb not null default '{"provolone_count":0,"parmesan_count":0,"portion_count":0}'::jsonb,
 version integer not null default 1,
 dispatch_id uuid references public.dairy_dispatches(id),
 declined_at timestamptz,
 updated_by uuid not null references public.staff_profiles(id),
 updated_at timestamptz not null default now(),
 unique(dispatch_date,customer_id)
);
alter table private.dispatch_order_lists enable row level security;
alter table private.dispatch_order_preparations enable row level security;
revoke all on private.dispatch_order_lists,private.dispatch_order_preparations from public,anon,authenticated;

create function public.create_dispatch_order_list(p_date date) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_date is null then raise exception 'Date required' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||p_date::text,0));
 if exists(select 1 from private.dispatch_order_lists where dispatch_date=p_date)
 or exists(select 1 from public.dairy_dispatches where dispatch_date=p_date and deleted_at is null) then
  raise exception 'Date already exists' using errcode='23505';
 end if;
 insert into private.dispatch_order_lists(dispatch_date,created_by) values(p_date,auth.uid());
 insert into private.dispatch_order_preparations(dispatch_date,customer_id,customer_name,updated_by)
 select p_date,id,name,auth.uid() from public.dairy_customers;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dispatch.list_created',jsonb_build_object('date',p_date));
end;
$$;
create function public.dispatch_order_preparation_page(p_date date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare selected date; result jsonb;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select coalesce(p_date,max(dispatch_date)) into selected from (
  select dispatch_date from private.dispatch_order_lists where deleted_at is null
  union select dispatch_date from public.dairy_dispatches where deleted_at is null
 ) dates;
 select jsonb_build_object('date',selected,'previous',(select max(dispatch_date) from private.dispatch_order_lists where deleted_at is null and dispatch_date<selected),
 'next',(select min(dispatch_date) from private.dispatch_order_lists where deleted_at is null and dispatch_date>selected),
 'rows',coalesce((select jsonb_agg(p.data||jsonb_build_object('id',p.id,'request_key',p.id,'version',p.version,'dispatch_date',p.dispatch_date,
 'customer_id',p.customer_id,'customer_name',p.customer_name,'destination',p.destination,'preparation',true,'delivered',false) order by p.customer_name,p.id)
 from private.dispatch_order_preparations p join private.dispatch_order_lists l using(dispatch_date)
 where p.dispatch_date=selected and l.deleted_at is null and p.declined_at is null and p.dispatch_id is null),'[]'::jsonb)) into result;
 return result;
end;
$$;
create function public.save_dispatch_order_preparation(p_id uuid,p_version integer,p_data jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare previous private.dispatch_order_preparations; k text; n integer; weight numeric;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from private.dispatch_order_preparations where id=p_id;
 if not found then raise exception 'Not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||previous.dispatch_date::text,0));
 select * into previous from private.dispatch_order_preparations where id=p_id for update;
 if previous.dispatch_id is not null or previous.declined_at is not null or exists(select 1 from private.dispatch_order_lists where dispatch_date=previous.dispatch_date and deleted_at is not null) then raise exception 'Closed preparation' using errcode='22023'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or p_data-array['provolone_count','parmesan_count','portion_count','provolone_kg','parmesan_kg','portion_kg']::text[]<>'{}'::jsonb then raise exception 'Invalid fields' using errcode='22023'; end if;
 foreach k in array array['provolone','parmesan','portion'] loop
  if coalesce(p_data->>(k||'_count'),'') !~ '^[0-9]{1,10}$' then raise exception 'Invalid count' using errcode='22023'; end if;
  n:=(p_data->>(k||'_count'))::integer;
  if n<0 then raise exception 'Invalid count' using errcode='22023'; end if;
  if p_data->>(k||'_kg') is not null then
   if (p_data->>(k||'_kg')) !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$' then raise exception 'Invalid weight' using errcode='22023'; end if;
   weight:=(p_data->>(k||'_kg'))::numeric;
   if weight<=0 or n=0 then raise exception 'Invalid weight' using errcode='22023'; end if;
  end if;
 end loop;
 update private.dispatch_order_preparations set data=p_data,version=version+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dispatch.preparation_saved',jsonb_build_object('id',p_id,'before',previous.data,'after',p_data));
end;
$$;
create function public.confirm_dispatch_order_preparation(p_id uuid,p_version integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous private.dispatch_order_preparations; result uuid; quantity bigint;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from private.dispatch_order_preparations where id=p_id;
 if not found then raise exception 'Not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||previous.dispatch_date::text,0));
 select * into previous from private.dispatch_order_preparations where id=p_id for update;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if previous.dispatch_id is not null or previous.declined_at is not null or exists(select 1 from private.dispatch_order_lists where dispatch_date=previous.dispatch_date and deleted_at is not null) then raise exception 'Closed preparation' using errcode='22023'; end if;
 quantity:=coalesce((previous.data->>'provolone_count')::bigint,0)+coalesce((previous.data->>'parmesan_count')::bigint,0)+coalesce((previous.data->>'portion_count')::bigint,0);
 if quantity>0 then
  result:=public.save_dairy_dispatch(null,null,previous.id,previous.data||jsonb_build_object('dispatch_date',previous.dispatch_date,'customer_id',previous.customer_id,'destination',previous.destination));
  update private.dispatch_order_preparations set dispatch_id=result,version=version+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
 else
  update private.dispatch_order_preparations set declined_at=now(),version=version+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
 end if;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),case when result is null then 'dispatch.no_order' else 'dispatch.order_confirmed' end,jsonb_build_object('preparation_id',p_id,'dispatch_id',result,'customer_id',previous.customer_id));
 return result;
end;
$$;
create function public.add_dispatch_order_preparation(p_key uuid,p_date date,p_customer uuid,p_destination text,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous private.dispatch_order_preparations; label text;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_key is null or p_date is null or p_destination is null then raise exception 'Invalid preparation' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||p_date::text,0));
 if exists(select 1 from private.dispatch_order_lists where dispatch_date=p_date and deleted_at is not null) then raise exception 'List deleted' using errcode='22023'; end if;
 select * into previous from private.dispatch_order_preparations where id=p_key;
 if found then
  if previous.dispatch_date<>p_date or previous.customer_id is distinct from p_customer or previous.destination<>p_destination or previous.data is distinct from p_data or previous.updated_by<>auth.uid() or previous.dispatch_id is not null or previous.declined_at is not null then raise exception 'Request key already used' using errcode='22023'; end if;
  return previous.id;
 end if;
 if p_destination='customer' then
  select name into label from public.dairy_customers where id=p_customer;
  if not found then raise exception 'Customer not found' using errcode='22023'; end if;
 else
  if p_customer is not null then raise exception 'Invalid customer' using errcode='22023'; end if;
  label:=case p_destination when 'consumption' then 'Consumo' when 'melting' then 'Fundición' when 'portioning' then 'Fraccionamiento' when 'discard' then 'Descarte' end;
  if label is null then raise exception 'Invalid destination' using errcode='22023'; end if;
 end if;
 insert into private.dispatch_order_lists(dispatch_date,created_by) values(p_date,auth.uid()) on conflict do nothing;
 insert into private.dispatch_order_preparations(id,dispatch_date,customer_id,customer_name,destination,updated_by) values(p_key,p_date,p_customer,label,p_destination,auth.uid());
 perform public.save_dispatch_order_preparation(p_key,1,p_data);
 return p_key;
end;
$$;
revoke all on function public.add_dispatch_order_preparation(uuid,date,uuid,text,jsonb) from public,anon;
grant execute on function public.add_dispatch_order_preparation(uuid,date,uuid,text,jsonb) to authenticated;
-- Cobranzas solo consulta filas efectivamente entregadas; los otros roles mantienen su lectura.
alter policy dispatches_read on public.dairy_dispatches using (
 (select private.has_access('dispatches.read')) and (
  (select private.has_access('dispatches.edit')) or delivered
 )
);
revoke all on function public.create_dispatch_order_list(date),public.dispatch_order_preparation_page(date),
 public.save_dispatch_order_preparation(uuid,integer,jsonb),public.confirm_dispatch_order_preparation(uuid,integer) from public,anon;
grant execute on function public.create_dispatch_order_list(date),public.dispatch_order_preparation_page(date),
 public.save_dispatch_order_preparation(uuid,integer,jsonb),public.confirm_dispatch_order_preparation(uuid,integer) to authenticated;
create function public.delete_dispatch_order_list(p_date date,p_expected jsonb,p_preparations jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare current_preparations jsonb;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_date is null or p_preparations is null or jsonb_typeof(p_preparations)<>'array' then raise exception 'Invalid list' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||p_date::text,0));
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'version',version) order by id),'[]'::jsonb) into current_preparations
 from private.dispatch_order_preparations where dispatch_date=p_date and dispatch_id is null and declined_at is null;
 if current_preparations is distinct from (select coalesce(jsonb_agg(item order by item->>'id'),'[]'::jsonb) from jsonb_array_elements(p_preparations) item) then raise exception 'Record changed' using errcode='40001'; end if;
 perform public.delete_dairy_dispatch(p_date,p_expected);
 update private.dispatch_order_lists set deleted_at=now() where dispatch_date=p_date and deleted_at is null;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dispatch.preparation_list_deleted',jsonb_build_object('date',p_date));
end;
$$;
revoke all on function public.delete_dispatch_order_list(date,jsonb,jsonb) from public,anon;
grant execute on function public.delete_dispatch_order_list(date,jsonb,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
