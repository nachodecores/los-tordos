-- Entregas desde la fila del cliente. No modifica cobros ni rendiciones.
begin;
alter table public.seller_sales add column delivered_at timestamptz,
 add column delivered_by uuid references public.staff_profiles(id) on delete restrict,
 add constraint seller_sale_delivery_evidence check((delivered_at is null)=(delivered_by is null));
alter table public.commercial_stock_movements add column seller_sale_id uuid references public.seller_sales(id) on delete restrict;
alter table public.commercial_stock_movements drop constraint stock_movement_shape;
alter table public.commercial_stock_movements add constraint stock_movement_shape check(
 (kind='entry' and quantity>0 and delta=quantity and order_id is null and seller_sale_id is null)
 or (kind='correction' and balance_after=quantity and reason is not null and order_id is null and seller_sale_id is null)
 or (kind='delivery' and quantity>0 and delta=-quantity and ((order_id is not null and seller_sale_id is null) or (order_id is null and seller_sale_id is not null)))
);
create unique index seller_sale_stock_delivery_once on public.commercial_stock_movements(seller_sale_id) where seller_sale_id is not null;

create function public.deliver_seller_sale(p_sale uuid) returns void
language plpgsql security definer set search_path='' as $$
declare sale public.seller_sales; account public.commercial_stock_accounts;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into sale from public.seller_sales where id=p_sale for update;
 if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
 if sale.seller_id<>auth.uid() and not private.has_access('users.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if sale.delivered_at is not null then return; end if;
 perform pg_advisory_xact_lock(hashtextextended('stock-account:'||sale.seller_id::text||':'||sale.product_id::text,0));
 select * into account from public.commercial_stock_accounts where courier_id=sale.seller_id and product_id=sale.product_id for update;
 if not found or account.balance<sale.package_count then raise exception 'Insufficient seller stock' using errcode='23514'; end if;
 update public.commercial_stock_accounts set balance=balance-sale.package_count,version=version+1,updated_at=now()
 where courier_id=sale.seller_id and product_id=sale.product_id;
 insert into public.commercial_stock_movements(request_key,request_hash,courier_id,product_id,kind,quantity,delta,balance_before,balance_after,reason,actor_id,seller_sale_id)
 values(gen_random_uuid(),sale.id::text,sale.seller_id,sale.product_id,'delivery',sale.package_count,-sale.package_count,account.balance,account.balance-sale.package_count,'Entrega venta #'||sale.number::text,auth.uid(),sale.id);
 update public.seller_sales set delivered_at=now(),delivered_by=auth.uid() where id=sale.id;
 insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),sale.seller_id,'seller_sale.delivered',jsonb_build_object('sale_id',sale.id,'package_count',sale.package_count));
end;
$$;
revoke all on function public.deliver_seller_sale(uuid) from public,anon;
grant execute on function public.deliver_seller_sale(uuid) to authenticated;

drop function public.customer_sale_balances(uuid[]);
create function public.customer_sale_balances(p_customers uuid[]) returns table(customer_id uuid,pending_count bigint,pending_amount text,pending_delivery_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customers is null or cardinality(p_customers)>1000 then raise exception 'Invalid customers' using errcode='22023'; end if;
 return query select c.id,count(s.id) filter(where s.payment_status='pending'),coalesce(sum(s.total_amount) filter(where s.payment_status='pending'),0)::text,
 count(s.id) filter(where s.delivered_at is null)
 from public.commercial_customers c left join public.seller_sales s on s.customer_id=c.id where c.id=any(p_customers) group by c.id;
end;
$$;
revoke all on function public.customer_sale_balances(uuid[]) from public,anon;
grant execute on function public.customer_sale_balances(uuid[]) to authenticated;

create or replace function public.customer_sale_history(p_customer uuid,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customer is null or p_offset is null or p_offset<0 then raise exception 'Invalid customer' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into result from (
 select s.id,s.number,s.created_at,s.product_name,s.package_count,s.total_kg::text,s.total_amount::text,s.payment_status,
 s.delivered_at,d.name as delivered_by_name,(private.has_access('seller_clients.manage') and (s.seller_id=auth.uid() or private.has_access('users.manage'))) as can_deliver,p.name as seller_name,s.paid_at,q.name as paid_by_name,s.payment_reference
 from public.seller_sales s join public.staff_profiles p on p.id=s.seller_id left join public.staff_profiles q on q.id=s.paid_by left join public.staff_profiles d on d.id=s.delivered_by
 where s.customer_id=p_customer order by s.created_at desc,s.id desc limit 50 offset p_offset
 ) r;
 return result;
end;
$$;
create or replace function public.customer_pending_deliveries(p_customer uuid,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customer is null or p_offset is null or p_offset<0 then raise exception 'Invalid customer' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into result from (
 select s.id,s.number,s.created_at,s.product_name,s.package_count,s.total_kg::text,s.total_amount::text,s.payment_status,
 s.delivered_at,d.name as delivered_by_name,(private.has_access('seller_clients.manage') and (s.seller_id=auth.uid() or private.has_access('users.manage'))) as can_deliver,p.name as seller_name,s.paid_at,q.name as paid_by_name,s.payment_reference
 from public.seller_sales s join public.staff_profiles p on p.id=s.seller_id left join public.staff_profiles q on q.id=s.paid_by left join public.staff_profiles d on d.id=s.delivered_by
 where s.customer_id=p_customer and s.delivered_at is null order by s.created_at desc,s.id desc limit 50 offset p_offset
 ) r;
 return result;
end;
$$;
revoke all on function public.customer_pending_deliveries(uuid,integer) from public,anon;
grant execute on function public.customer_pending_deliveries(uuid,integer) to authenticated;
create or replace function public.delete_seller_customer(p_id uuid,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.commercial_customers;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into previous from public.commercial_customers where id=p_id for update;
 if not found or previous.deleted_at is not null then raise exception 'Customer not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if exists(select 1 from public.seller_sales where customer_id=p_id and (payment_status='pending' or delivered_at is null)) then raise exception 'Customer has pending sales' using errcode='23514'; end if;
 update public.commercial_customers set deleted_at=now(),updated_at=now(),updated_by=auth.uid(),version=version+1 where id=p_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'seller_customer.deleted',jsonb_build_object('customer_id',p_id,'before',to_jsonb(previous)));
end;
$$;
notify pgrst,'reload schema';
commit;
