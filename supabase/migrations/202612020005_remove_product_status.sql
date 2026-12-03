-- Todos los productos forman parte del catalogo; elimina el estado de habilitacion.
-- No elimina productos ni modifica precios o ventas existentes.
begin;
alter table public.commercial_products drop column active;
create or replace function public.save_commercial_product(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result_id uuid; current_version integer; grams integer; kg_price numeric; package_price numeric;
begin
  if not private.has_access('catalog.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_data is null or jsonb_typeof(p_data)<>'object'
    or p_data - array['sku','name','nominal_weight_grams','price_per_kg']::text[] <> '{}'::jsonb then
    raise exception 'Invalid product fields' using errcode='22023';
  end if;
  if nullif(trim(p_data->>'sku'),'') is null or nullif(trim(p_data->>'name'),'') is null then
    raise exception 'Code and name required' using errcode='22023';
  end if;

  if nullif(p_data->>'price_per_kg','') is not null and (p_data->>'price_per_kg') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then
    raise exception 'Invalid price' using errcode='22023';
  end if;
  if nullif(p_data->>'nominal_weight_grams','') is not null and (p_data->>'nominal_weight_grams') !~ '^[0-9]+$' then
    raise exception 'Invalid weight' using errcode='22023';
  end if;
  grams:=nullif(p_data->>'nominal_weight_grams','')::integer;
  kg_price:=nullif(p_data->>'price_per_kg','')::numeric;
  if grams<=0 or kg_price<=0 then raise exception 'Invalid price or weight' using errcode='22023'; end if;
  package_price:=round(grams::numeric*kg_price/1000,2);
  if grams is null or kg_price is null or package_price<=0 then
    raise exception 'Weight and kg price required' using errcode='22023';
  end if;
  if p_id is null then
    insert into public.commercial_products(sku,name,nominal_weight_grams,price_per_kg,unit_price,currency,updated_by)
    values(upper(trim(p_data->>'sku')),trim(p_data->>'name'),nullif(p_data->>'nominal_weight_grams','')::integer,
      kg_price,package_price,'UYU',
      auth.uid()) returning id into result_id;
  else
    select version into current_version from public.commercial_products where id=p_id for update;
    if not found then raise exception 'Product not found' using errcode='P0002'; end if;
    if p_version is null or p_version<>current_version then raise exception 'Record changed' using errcode='40001'; end if;
    update public.commercial_products set sku=upper(trim(p_data->>'sku')),name=trim(p_data->>'name'),
      nominal_weight_grams=nullif(p_data->>'nominal_weight_grams','')::integer,
      price_per_kg=kg_price,unit_price=package_price,currency='UYU',
      updated_by=auth.uid(),updated_at=now(),version=version+1
      where id=p_id returning id into result_id;
  end if;
  return result_id;
end;
$$;

create or replace function public.seller_sale_products() returns table(id uuid,name text,nominal_weight_grams integer,price_per_kg text,unit_price text,version integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.name,p.nominal_weight_grams,p.price_per_kg::text,p.unit_price::text,p.version from public.commercial_products p
 order by p.name,p.id;
end;
$$;

create or replace function public.register_seller_sale(p_key uuid,p_customer uuid,p_product uuid,p_product_version integer,p_count integer,p_kg text) returns uuid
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
 select * into product from public.commercial_products where id=p_product for share;
 if not found then raise exception 'Product not found' using errcode='P0002'; end if;
 if product.nominal_weight_grams is null or product.price_per_kg is null or product.unit_price is null then raise exception 'Product price and weight required' using errcode='22023'; end if;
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
notify pgrst,'reload schema';
commit;
