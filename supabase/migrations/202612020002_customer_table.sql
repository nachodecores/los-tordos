-- Tabla editable y baja logica de clientes; conserva direcciones e historiales.
begin;
alter table public.commercial_customers add column deleted_at timestamptz;
alter policy seller_customers_read on public.commercial_customers using (
 deleted_at is null and (select private.has_access('seller_clients.manage'))
);
alter policy seller_addresses_read on public.commercial_addresses using (
 (select private.has_access('seller_clients.manage')) and exists(
 select 1 from public.commercial_customers c where c.id=customer_id and c.deleted_at is null)
);
create or replace function public.save_seller_customer(p_id uuid,p_version integer,p_address_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.commercial_customers; result public.commercial_customers; address_row public.commercial_addresses;
 v_address text; v_notes text;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['name','phone','address_text','notes']::text[] <> '{}'::jsonb
  or jsonb_typeof(p_data->'name') is distinct from 'string'
  or jsonb_typeof(p_data->'phone') is distinct from 'string'
  or jsonb_typeof(p_data->'address_text') is distinct from 'string'
  or length(trim(p_data->>'name')) not between 1 and 160
  or coalesce(p_data->>'phone','') !~ '^\+[1-9][0-9]{7,14}$'
  or length(trim(p_data->>'address_text')) not between 1 and 500
  or (p_data ? 'notes' and jsonb_typeof(p_data->'notes') not in ('string','null'))
  or length(p_data->>'notes')>1000 then raise exception 'Invalid customer' using errcode='22023'; end if;
 v_address:=trim(p_data->>'address_text');v_notes:=nullif(trim(p_data->>'notes'),'');
 if p_id is not null then
  select * into previous from public.commercial_customers where id=p_id for update;
  if not found or previous.deleted_at is not null then raise exception 'Customer not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 end if;
 if p_id is null then
  if p_version is not null or p_address_version is not null then raise exception 'Record changed' using errcode='40001'; end if;
  insert into public.commercial_customers(name,phone,created_by,updated_by)
   values(trim(p_data->>'name'),p_data->>'phone',auth.uid(),auth.uid()) returning * into result;
 else
  update public.commercial_customers set name=trim(p_data->>'name'),phone=p_data->>'phone',
   updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 select * into address_row from public.commercial_addresses where customer_id=result.id for update;
 if found then
  if p_address_version is distinct from address_row.version then raise exception 'Record changed' using errcode='40001'; end if;
  update public.commercial_addresses set address_text=v_address,notes=v_notes,
   latitude=case when commercial_addresses.address_text is distinct from v_address then null else latitude end,
   longitude=case when commercial_addresses.address_text is distinct from v_address then null else longitude end,
   location_verified_at=case when commercial_addresses.address_text is distinct from v_address then null else location_verified_at end,
   version=version+1,updated_by=auth.uid(),updated_at=now() where id=address_row.id;
 else
  if p_address_version is not null then raise exception 'Record changed' using errcode='40001'; end if;
  insert into public.commercial_addresses(customer_id,address_text,notes,updated_by)
   values(result.id,v_address,v_notes,auth.uid());
 end if;
 insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),result.created_by,
  case when p_id is null then 'seller_customer.created' else 'seller_customer.updated' end,
  jsonb_build_object('customer_id',result.id,'before',case when p_id is null then null else to_jsonb(previous) end,
   'after',to_jsonb(result),'previous_address',to_jsonb(address_row),'address_text',v_address,'notes',v_notes));
 return result.id;
end;
$$;
create function public.delete_seller_customer(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.commercial_customers;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from public.commercial_customers where id=p_id for update;
 if not found or previous.deleted_at is not null then raise exception 'Customer not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 update public.commercial_customers set deleted_at=now(),updated_at=now(),updated_by=auth.uid(),version=version+1 where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'seller_customer.deleted',jsonb_build_object('customer_id',p_id,'before',to_jsonb(previous)));
end;
$$;
revoke all on function public.delete_seller_customer(uuid,integer) from public,anon;
grant execute on function public.delete_seller_customer(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;