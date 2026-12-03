-- Registro inicial de ventas. No registra entrega, cobro, comision ni movimientos de stock.
begin;
create table public.seller_sales (
 id uuid primary key default gen_random_uuid(),
 number bigint generated always as identity unique,
 request_key uuid not null unique,
 seller_id uuid not null references public.staff_profiles(id) on delete restrict,
 customer_id uuid not null references public.commercial_customers(id) on delete restrict,
 customer_name text not null, customer_phone text not null, delivery_address text not null,
 product_id uuid not null references public.commercial_products(id) on delete restrict,
 product_name text not null, product_version integer not null,
 package_count integer not null check(package_count>0),
 reference_weight_grams integer not null check(reference_weight_grams>0),
 total_kg numeric(12,3) not null check(total_kg>0),
 price_per_kg numeric(12,2) not null check(price_per_kg>0),
 package_price numeric(12,2) not null check(package_price>0),
 total_amount numeric(18,2) generated always as (package_count::numeric*package_price) stored,
 payment_status text not null default 'pending' check(payment_status='pending'),
 created_at timestamptz not null default now()
);
create index seller_sales_customer_idx on public.seller_sales(customer_id,created_at);
create index seller_sales_seller_idx on public.seller_sales(seller_id,created_at);
alter table public.seller_sales enable row level security;
revoke all on public.seller_sales from public,anon,authenticated;
grant select on public.seller_sales to authenticated;
create policy seller_sales_read on public.seller_sales for select to authenticated using (
 (select private.has_access('seller_clients.manage')) and (seller_id=auth.uid() or (select private.has_access('users.manage')))
);

-- Catalogo acotado para vendedores sin ampliar acceso a configuracion o precios mayoristas.
create function public.seller_sale_products() returns table(id uuid,name text,nominal_weight_grams integer,price_per_kg text,unit_price text,version integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.name,p.nominal_weight_grams,p.price_per_kg::text,p.unit_price::text,p.version from public.commercial_products p
 where p.active and p.price_per_kg is not null order by p.name,p.id;
end;
$$;

create function public.register_seller_sale(p_key uuid,p_customer uuid,p_product uuid,p_product_version integer,p_count integer,p_kg text) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.seller_sales; customer public.commercial_customers; product public.commercial_products;
 address_text text; weight numeric; result_id uuid;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_key is null or p_customer is null or p_product is null or p_count is null or p_count<1
 or p_product_version is null or (p_kg is not null and p_kg !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$') then
 raise exception 'Invalid sale' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('seller-sale:'||p_key::text,0));
 select * into previous from public.seller_sales where request_key=p_key;
 if found then
  if previous.seller_id<>auth.uid() or previous.customer_id<>p_customer or previous.product_id<>p_product
  or previous.product_version<>p_product_version or previous.package_count<>p_count
  or previous.total_kg is distinct from coalesce(p_kg::numeric,previous.reference_weight_grams::numeric*p_count/1000) then
   raise exception 'Request key already used' using errcode='22023';
  end if;
  return previous.id;
 end if;
 select * into customer from public.commercial_customers where id=p_customer and deleted_at is null for share;
 if not found then raise exception 'Customer not found' using errcode='P0002'; end if;
 select a.address_text into address_text from public.commercial_addresses a where a.customer_id=customer.id for share;
 if address_text is null then raise exception 'Delivery address required' using errcode='22023'; end if;
 select * into product from public.commercial_products where id=p_product and active and price_per_kg is not null for share;
 if not found then raise exception 'Product not found' using errcode='P0002'; end if;
 if product.version<>p_product_version then raise exception 'Record changed' using errcode='40001'; end if;
 weight:=coalesce(p_kg::numeric,product.nominal_weight_grams::numeric*p_count/1000);
 if weight<=0 then raise exception 'Positive weight required' using errcode='22023'; end if;
 insert into public.seller_sales(request_key,seller_id,customer_id,customer_name,customer_phone,delivery_address,
 product_id,product_name,product_version,package_count,reference_weight_grams,total_kg,price_per_kg,package_price)
 values(p_key,auth.uid(),customer.id,customer.name,customer.phone,address_text,product.id,product.name,product.version,
 p_count,product.nominal_weight_grams,weight,product.price_per_kg,product.unit_price) returning id into result_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'seller_sale.created',jsonb_build_object('sale_id',result_id,'customer_id',customer.id));
 return result_id;
end;
$$;
revoke all on function public.seller_sale_products(),public.register_seller_sale(uuid,uuid,uuid,integer,integer,text) from public,anon;
grant execute on function public.seller_sale_products(),public.register_seller_sale(uuid,uuid,uuid,integer,integer,text) to authenticated;
notify pgrst,'reload schema';
commit;
