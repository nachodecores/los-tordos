-- Rol Produccion: carga y corrige elaboraciones y despachos, sin borrar ni marcar entregas.

begin;

select pg_advisory_xact_lock(74673001);

alter table public.staff_profiles drop constraint staff_profiles_roles_check;

alter table public.staff_invitations drop constraint staff_invitations_roles_check;

alter table public.staff_profiles add constraint staff_profiles_roles_check check(cardinality(roles)>0 and array_position(roles,null) is null and roles <@ array['admin','reparto','cobranzas','logistica','produccion']::text[]);

alter table public.staff_invitations add constraint staff_invitations_roles_check check(cardinality(roles)>0 and array_position(roles,null) is null and roles <@ array['admin','reparto','cobranzas','logistica','produccion']::text[]);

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

create or replace function public.reserve_staff_invitation(p_email text,p_name text,p_roles text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invitation_id uuid; previous public.staff_profiles; invitation public.staff_invitations;
begin
  perform pg_advisory_xact_lock(74673001);
  if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_email is null or p_name is null or p_roles is null or array_position(p_roles,null) is not null or p_email <> lower(trim(p_email)) or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(trim(p_name)) not between 1 and 100 or cardinality(p_roles) < 1
    or not (p_roles <@ array['admin','reparto','cobranzas','logistica','produccion']::text[]) then
    raise exception 'Invalid invitation' using errcode = '22023';
  end if;
  select * into previous from public.staff_profiles where email=p_email for update;
  if found then
   if previous.deleted_at is null then raise exception 'User already exists' using errcode='23505'; end if;
   select * into invitation from public.staff_invitations where email=p_email for update;
   if invitation.id is not null and invitation.auth_user_id is distinct from previous.id then
    raise exception 'Invitation account mismatch' using errcode='23514';
   end if;
   -- Una invitacion nueva no debe rehabilitar sesiones antiguas.
   delete from auth.sessions where user_id=previous.id;
   update public.staff_profiles set deleted_at=null,active=true,onboarding_required=true,
    name=trim(p_name),roles=p_roles,updated_at=now() where id=previous.id;
   if invitation.id is null then
    insert into public.staff_invitations(email,name,roles,invited_by,auth_user_id)
     values(p_email,trim(p_name),p_roles,auth.uid(),previous.id) returning id into invitation_id;
   else
    update public.staff_invitations set name=trim(p_name),roles=p_roles,invited_by=auth.uid(),
     delivery_status='pending',sent_at=null where id=invitation.id returning id into invitation_id;
   end if;
   insert into public.access_audit(actor_id,target_id,action,details)
    values(auth.uid(),previous.id,'user.reinvited',jsonb_build_object('invitation_id',invitation_id,
     'previous',jsonb_build_object('name',previous.name,'roles',previous.roles,'deleted_at',previous.deleted_at),
     'name',trim(p_name),'roles',p_roles));
   return invitation_id;
  end if;
  insert into public.staff_invitations(email,name,roles,invited_by)
    values(p_email,trim(p_name),p_roles,auth.uid()) returning id into invitation_id;
  insert into public.access_audit(actor_id,action,details)
    values(auth.uid(),'invitation.created',jsonb_build_object('invitation_id',invitation_id,'roles',p_roles));
  return invitation_id;
end;
$$;

create or replace function public.update_staff_access(p_id uuid,p_name text,p_roles text[],p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare previous public.staff_profiles;
begin
  -- Serializa cambios de permisos, incluso desactivaciones simultáneas de administradores.
  perform pg_advisory_xact_lock(74673001);
  if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_active is null or array_position(p_roles,null) is not null or p_roles is null or cardinality(p_roles)<1
     or not (p_roles <@ array['admin','reparto','cobranzas','logistica','produccion']::text[])
     or p_name is null or length(trim(p_name)) not between 1 and 100 then
    raise exception 'Invalid access' using errcode = '22023';
  end if;
  select * into previous from public.staff_profiles where id = p_id for update;
  if previous.id is null or previous.deleted_at is not null then raise exception 'User not found' using errcode='P0002'; end if;
  if previous.active and previous.roles @> array['admin']::text[]
     and (not p_active or not (p_roles @> array['admin']::text[]))
     and not exists(select 1 from public.staff_profiles where id<>p_id and active and not onboarding_required and roles @> array['admin']::text[]) then
    raise exception 'Cannot remove last administrator' using errcode = '23514';
  end if;
  update public.staff_profiles set name=trim(p_name),roles=p_roles,active=p_active,updated_at=now() where id=p_id;
  insert into public.access_audit(actor_id,target_id,action,details)
    values(auth.uid(),p_id,'access.updated',jsonb_build_object(
      'previous',jsonb_build_object('name',previous.name,'roles',previous.roles,'active',previous.active),
      'next',jsonb_build_object('name',trim(p_name),'roles',p_roles,'active',p_active)));
end;
$$;

create or replace function public.save_production_batch(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.production_batches; result public.production_batches;
 batch_date date; liters numeric; provo integer; parme integer;
begin
 if not private.has_access('production.edit') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['elaboration_date','milk_liters','provolone_count','parmesan_count','comment']::text[] <> '{}'::jsonb
  or coalesce(p_data->>'elaboration_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  or coalesce(p_data->>'milk_liters','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$'
  or coalesce(p_data->>'provolone_count','') !~ '^[0-9]{1,10}$'
  or coalesce(p_data->>'parmesan_count','') !~ '^[0-9]{1,10}$'
  or (p_data ? 'comment' and jsonb_typeof(p_data->'comment') not in ('string','null'))
  or length(trim(p_data->>'comment'))>1000 then
  raise exception 'Invalid production fields' using errcode='22023';
 end if;
 begin batch_date:=(p_data->>'elaboration_date')::date;
 exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'Invalid date' using errcode='22023';
 end;
 liters:=(p_data->>'milk_liters')::numeric;
 provo:=(p_data->>'provolone_count')::integer;
 parme:=(p_data->>'parmesan_count')::integer;
 if p_id is null then
  insert into public.production_batches(elaboration_date,milk_liters,provolone_count,parmesan_count,comment,created_by,updated_by)
   values(batch_date,liters,provo,parme,nullif(trim(p_data->>'comment'),''),auth.uid(),auth.uid()) returning * into result;
 else
  select * into previous from public.production_batches where id=p_id for update;
  if not found or previous.deleted_at is not null then raise exception 'Production not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
  update public.production_batches set elaboration_date=batch_date,milk_liters=liters,provolone_count=provo,
   parmesan_count=parme,comment=case when p_data ? 'comment' then nullif(trim(p_data->>'comment'),'') else previous.comment end,updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 insert into public.production_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  values(result.id,auth.uid(),case when p_id is null then 'created' else 'updated' end,
   case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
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
 insert into public.dairy_dispatch_events(dispatch_id,actor_id,before_data,after_data)
 values(result.id,auth.uid(),case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 -- Auditoria financiera separada del historial operativo.
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_dispatch.saved',jsonb_build_object(
  'dispatch_id',result.id,'previous_valuation',case when p_id is null then null else to_jsonb(old_value) end,
  'valuation',valuation,'estimated_total',total,'provolone_price_per_kg',price_provo,'parmesan_price_per_kg',price_parme,'portion_price_per_package',price_portion));
 return result.id;
end;
$$;

alter policy production_read on public.production_batches using ((select private.has_access('production.edit')));

alter policy production_events_read on public.production_batch_events using ((select private.has_access('production.edit')));

notify pgrst,'reload schema';

commit;