-- Saldos e historial por cliente; confirmacion manual de pago autorizada.
begin;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'staff.access' then true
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
alter policy seller_customers_read on public.commercial_customers using (deleted_at is null and (select private.has_access('seller_clients.read')));
alter policy seller_addresses_read on public.commercial_addresses using ((select private.has_access('seller_clients.read')) and exists(select 1 from public.commercial_customers c where c.id=customer_id and c.deleted_at is null));
create or replace function public.seller_customer_authors() returns table(id uuid,name text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.name from public.staff_profiles p where exists(select 1 from public.commercial_customers c where c.created_by=p.id) order by p.name,p.id;
end;
$$;
alter table public.seller_sales drop constraint seller_sales_payment_status_check;
alter table public.seller_sales add column paid_at timestamptz,add column paid_by uuid references public.staff_profiles(id) on delete restrict,add column payment_reference text;
alter table public.seller_sales add constraint seller_sales_payment_status_check check(payment_status in ('pending','paid')),
 add constraint seller_sales_payment_evidence check((payment_status='pending' and paid_at is null and paid_by is null and payment_reference is null) or (payment_status='paid' and paid_at is not null and paid_by is not null and length(trim(payment_reference)) between 1 and 200));

create function public.customer_sale_balances(p_customers uuid[]) returns table(customer_id uuid,pending_count bigint,pending_amount text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customers is null or cardinality(p_customers)>1000 then raise exception 'Invalid customers' using errcode='22023'; end if;
 return query select c.id,count(s.id),coalesce(sum(s.total_amount),0)::text from public.commercial_customers c
 left join public.seller_sales s on s.customer_id=c.id and s.payment_status='pending'
 where c.id=any(p_customers) group by c.id;
end;
$$;
create function public.customer_sale_history(p_customer uuid,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customer is null or p_offset is null or p_offset<0 then raise exception 'Invalid customer' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into result from (
 select s.id,s.number,s.created_at,s.product_name,s.package_count,s.total_kg::text,s.total_amount::text,s.payment_status,
 p.name as seller_name,s.paid_at,q.name as paid_by_name,s.payment_reference
 from public.seller_sales s join public.staff_profiles p on p.id=s.seller_id left join public.staff_profiles q on q.id=s.paid_by
 where s.customer_id=p_customer order by s.created_at desc,s.id desc limit 50 offset p_offset
 ) r;
 return result;
end;
$$;
create function public.confirm_seller_sale_payment(p_sale uuid,p_reference text) returns void
language plpgsql security definer set search_path='' as $$
declare sale public.seller_sales;
begin
 if not private.has_access('collections.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_reference is null or length(trim(p_reference)) not between 1 and 200 then raise exception 'Payment reference required' using errcode='22023'; end if;
 select * into sale from public.seller_sales where id=p_sale for update;
 if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
 if sale.payment_status='paid' then return; end if;
 update public.seller_sales set payment_status='paid',paid_at=now(),paid_by=auth.uid(),payment_reference=trim(p_reference) where id=p_sale;
 insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),sale.seller_id,'seller_sale.payment_confirmed',jsonb_build_object('sale_id',sale.id,'amount',sale.total_amount::text,'reference',trim(p_reference)));
end;
$$;
create or replace function public.delete_seller_customer(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.commercial_customers;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from public.commercial_customers where id=p_id for update;
 if not found or previous.deleted_at is not null then raise exception 'Customer not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if exists(select 1 from public.seller_sales where customer_id=p_id and payment_status='pending') then raise exception 'Customer has unpaid sales' using errcode='23514'; end if;
 update public.commercial_customers set deleted_at=now(),updated_at=now(),updated_by=auth.uid(),version=version+1 where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'seller_customer.deleted',jsonb_build_object('customer_id',p_id,'before',to_jsonb(previous)));
end;
$$;
revoke all on function public.customer_sale_balances(uuid[]),public.customer_sale_history(uuid,integer),public.confirm_seller_sale_payment(uuid,text) from public,anon;
grant execute on function public.customer_sale_balances(uuid[]),public.customer_sale_history(uuid,integer),public.confirm_seller_sale_payment(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
