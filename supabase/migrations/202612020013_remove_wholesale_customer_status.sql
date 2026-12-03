-- Todos los clientes por mayor estan disponibles. Conserva clientes, precios y despachos.
begin;
drop view public.dairy_customer_profiles;
alter table public.dairy_customers drop column active;
create view public.dairy_customer_profiles with (security_invoker=true) as
 select c.id,c.name,c.version,
  p.provolone_price_per_kg::text as provolone_price_per_kg,
  p.parmesan_price_per_kg::text as parmesan_price_per_kg,
  p.portion_price_per_package::text as portion_price_per_package
 from public.dairy_customers c join public.dairy_customer_prices p on p.customer_id=c.id;
revoke all on public.dairy_customer_profiles from public,anon,authenticated;
grant select on public.dairy_customer_profiles to authenticated;

create or replace function public.save_dairy_customer(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_customers; previous_prices public.dairy_customer_prices;
 result public.dairy_customers; result_prices public.dairy_customer_prices;
 field_name text; price_text text;
begin
 if not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['name','provolone_price_per_kg','parmesan_price_per_kg','portion_price_per_package']::text[] <> '{}'::jsonb
  or jsonb_typeof(p_data->'name') is distinct from 'string'
  or length(trim(p_data->>'name')) not between 1 and 160
  then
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
  insert into public.dairy_customers(name,created_by,updated_by)
   values(trim(p_data->>'name'),auth.uid(),auth.uid()) returning * into result;
 else
  select * into previous from public.dairy_customers where id=p_id for update;
  if not found then raise exception 'Customer not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  select * into previous_prices from public.dairy_customer_prices where customer_id=p_id;
  update public.dairy_customers set name=trim(p_data->>'name'),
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
create or replace function public.save_dairy_dispatch(p_id uuid,p_version integer,p_key uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_dispatches; result public.dairy_dispatches; incoming public.dairy_dispatches;
 customer public.dairy_customers; prices public.dairy_customer_prices; old_value public.dairy_dispatch_valuations;
 price_provo numeric; price_parme numeric; price_portion numeric; total numeric; valuation text;
 key_name text; raw text; request_hash text;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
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
 insert into public.dairy_dispatch_events(dispatch_id,actor_id,before_data,after_data)
 values(result.id,auth.uid(),case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 -- Auditoria financiera separada del historial operativo.
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_dispatch.saved',jsonb_build_object(
  'dispatch_id',result.id,'previous_valuation',case when p_id is null then null else to_jsonb(old_value) end,
  'valuation',valuation,'estimated_total',total,'provolone_price_per_kg',price_provo,'parmesan_price_per_kg',price_parme,'portion_price_per_package',price_portion));
 return result.id;
end;
$$;
notify pgrst,'reload schema';
commit;
