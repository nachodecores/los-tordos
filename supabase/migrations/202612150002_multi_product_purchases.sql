-- Una compra agrupa varios productos. Conserva ventas anteriores y sus movimientos.
begin;
-- El circuito anterior había retirado esta RPC. Sigue verificando stock.manage internamente.
grant execute on function public.record_commercial_stock(uuid,uuid,uuid,text,integer,integer,text) to authenticated;
create table public.seller_purchases (
 id uuid primary key,
 seller_id uuid not null references public.staff_profiles(id) on delete restrict,
 customer_id uuid not null references public.commercial_customers(id) on delete restrict,
 request_items jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.seller_purchases enable row level security;
revoke all on public.seller_purchases from public,anon,authenticated;
alter table public.seller_sales add column purchase_id uuid references public.seller_purchases(id) on delete restrict;
create index seller_sales_purchase_idx on public.seller_sales(purchase_id);
create unique index seller_purchase_product_once on public.seller_sales(purchase_id,product_id) where purchase_id is not null;

create function public.register_seller_purchase(p_key uuid,p_customer uuid,p_items jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare previous public.seller_purchases; normalized jsonb; item jsonb; sale_id uuid; result jsonb;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_key is null or p_customer is null or p_items is null or jsonb_typeof(p_items)<>'array' then raise exception 'Invalid purchase' using errcode='22023'; end if;
 if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Invalid purchase' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(item)<>'object' or item-array['product_id','version','quantity']::text[]<>'{}'::jsonb
   or coalesce(item->>'product_id','')='' or coalesce(item->>'version','')!~'^[1-9][0-9]*$'
   or coalesce(item->>'quantity','')!~'^[1-9][0-9]*$' then raise exception 'Invalid purchase item' using errcode='22023'; end if;
 end loop;
 if (select count(distinct (value->>'product_id')::uuid) from jsonb_array_elements(p_items))<>jsonb_array_length(p_items) then raise exception 'Duplicate product' using errcode='22023'; end if;
 select jsonb_agg(value order by (value->>'product_id')::uuid) into normalized from jsonb_array_elements(p_items);
 perform pg_advisory_xact_lock(hashtextextended('seller-purchase:'||p_key::text,0));
 select * into previous from public.seller_purchases where id=p_key;
 if found then
  if previous.seller_id<>auth.uid() or previous.customer_id<>p_customer or previous.request_items<>normalized then raise exception 'Request key already used' using errcode='22023'; end if;
 else
  insert into public.seller_purchases(id,seller_id,customer_id,request_items) values(p_key,auth.uid(),p_customer,normalized);
  for item in select value from jsonb_array_elements(normalized) loop
   sale_id:=public.register_seller_sale(gen_random_uuid(),p_customer,(item->>'product_id')::uuid,(item->>'version')::integer,(item->>'quantity')::integer,null);
   update public.seller_sales set purchase_id=p_key where id=sale_id;
  end loop;
  insert into public.access_audit(actor_id,action,details) values(auth.uid(),'seller_purchase.created',jsonb_build_object('purchase_id',p_key));
 end if;
 select jsonb_build_object('id',p_key,'total_amount',sum(total_amount)::text,'package_count',sum(package_count)) into result from public.seller_sales where purchase_id=p_key;
 return result;
end;
$$;
revoke all on function public.register_seller_purchase(uuid,uuid,jsonb) from public,anon;
grant execute on function public.register_seller_purchase(uuid,uuid,jsonb) to authenticated;

-- Cobrar o entregar desde cualquier renglón opera sobre la compra completa.
alter function public.confirm_seller_sale_payment(uuid,text) set schema private;
alter function private.confirm_seller_sale_payment(uuid,text) rename to confirm_seller_sale_payment_line;
revoke all on function private.confirm_seller_sale_payment_line(uuid,text) from public,anon,authenticated;
create function public.confirm_seller_sale_payment(p_sale uuid,p_reference text) returns void
language plpgsql security definer set search_path='' as $$
declare purchase uuid; line record;
begin
 if not private.has_access('collections.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select purchase_id into purchase from public.seller_sales where id=p_sale;
 if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
 if purchase is not null then perform 1 from public.seller_purchases where id=purchase for update; end if;
 for line in select id from public.seller_sales where (purchase is not null and purchase_id=purchase) or (purchase is null and id=p_sale) order by id loop
  perform private.confirm_seller_sale_payment_line(line.id,p_reference);
 end loop;
end;
$$;
alter function public.deliver_seller_sale(uuid) set schema private;
alter function private.deliver_seller_sale(uuid) rename to deliver_seller_sale_line;
revoke all on function private.deliver_seller_sale_line(uuid) from public,anon,authenticated;
create function public.deliver_seller_sale(p_sale uuid) returns void
language plpgsql security definer set search_path='' as $$
declare purchase uuid; line record; owner uuid;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select purchase_id,seller_id into purchase,owner from public.seller_sales where id=p_sale;
 if not found then raise exception 'Sale not found' using errcode='P0002'; end if;
 if owner<>auth.uid() and not private.has_access('users.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if purchase is not null then perform 1 from public.seller_purchases where id=purchase for update; end if;
 for line in select id from public.seller_sales where (purchase is not null and purchase_id=purchase) or (purchase is null and id=p_sale) order by product_id,id loop
  perform private.deliver_seller_sale_line(line.id);
 end loop;
end;
$$;
revoke all on function public.confirm_seller_sale_payment(uuid,text),public.deliver_seller_sale(uuid) from public,anon;
grant execute on function public.confirm_seller_sale_payment(uuid,text),public.deliver_seller_sale(uuid) to authenticated;

create or replace function public.customer_sale_balances(p_customers uuid[]) returns table(customer_id uuid,pending_count bigint,pending_amount text,pending_delivery_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customers is null or cardinality(p_customers)>1000 then raise exception 'Invalid customers' using errcode='22023'; end if;
 return query select c.id,count(distinct coalesce(s.purchase_id,s.id)) filter(where s.payment_status='pending'),
 coalesce(sum(s.total_amount) filter(where s.payment_status='pending'),0)::text,
 count(distinct coalesce(s.purchase_id,s.id)) filter(where s.delivered_at is null)
 from public.commercial_customers c left join public.seller_sales s on s.customer_id=c.id where c.id=any(p_customers) group by c.id;
end;
$$;

create function private.purchase_history(p_customer uuid,p_offset integer,p_pending boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('seller_clients.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_customer is null or p_offset is null or p_offset<0 then raise exception 'Invalid customer' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into result from (
  select (array_agg(s.id order by s.id))[1] as id,min(s.number) as number,min(s.created_at) as created_at,
   string_agg(s.product_name,', ' order by s.product_name) as product_name,sum(s.package_count) as package_count,
   sum(s.total_kg)::text as total_kg,sum(s.total_amount)::text as total_amount,
   case when bool_and(s.payment_status='paid') then 'paid' else 'pending' end as payment_status,
   case when bool_and(s.delivered_at is not null) then max(s.delivered_at) end as delivered_at,
   max(d.name) as delivered_by_name,max(p.name) as seller_name,max(s.paid_at) as paid_at,max(q.name) as paid_by_name,max(s.payment_reference) as payment_reference,
   (private.has_access('seller_clients.manage') and (s.seller_id=auth.uid() or private.has_access('users.manage'))) as can_deliver,
   jsonb_agg(jsonb_build_object('product_name',s.product_name,'package_count',s.package_count,'total_kg',s.total_kg::text,'total_amount',s.total_amount::text) order by s.product_name) as items
  from public.seller_sales s join public.staff_profiles p on p.id=s.seller_id
  left join public.staff_profiles q on q.id=s.paid_by left join public.staff_profiles d on d.id=s.delivered_by
  where s.customer_id=p_customer group by coalesce(s.purchase_id,s.id),s.seller_id
  having not p_pending or bool_or(s.delivered_at is null)
  order by created_at desc,id desc limit 50 offset p_offset
 ) r;
 return result;
end;
$$;
revoke all on function private.purchase_history(uuid,integer,boolean) from public,anon,authenticated;
create or replace function public.customer_sale_history(p_customer uuid,p_offset integer default 0) returns jsonb
language sql stable security definer set search_path='' as $$select private.purchase_history(p_customer,p_offset,false)$$;
create or replace function public.customer_pending_deliveries(p_customer uuid,p_offset integer default 0) returns jsonb
language sql stable security definer set search_path='' as $$select private.purchase_history(p_customer,p_offset,true)$$;
notify pgrst,'reload schema';
commit;
