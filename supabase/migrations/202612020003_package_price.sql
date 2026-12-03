-- Precio por paquete calculado con peso de referencia y precio por kg.
-- No modifica precios existentes, pedidos ni importes historicos.
begin;
alter table public.commercial_products add column price_per_kg numeric(12,2) check(price_per_kg>0);
alter table public.commercial_products add constraint commercial_products_package_formula
 check(price_per_kg is null or unit_price is not distinct from round(nominal_weight_grams::numeric*price_per_kg/1000,2));
create or replace function public.save_commercial_product(p_id uuid,p_version integer,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result_id uuid; current_version integer; grams integer; kg_price numeric; package_price numeric;
begin
  if not private.has_access('catalog.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_data is null or jsonb_typeof(p_data)<>'object'
    or p_data - array['sku','name','nominal_weight_grams','price_per_kg','active']::text[] <> '{}'::jsonb then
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
  if coalesce((p_data->>'active')::boolean,false) and (grams is null or kg_price is null or package_price<=0) then
    raise exception 'Weight and kg price required' using errcode='22023';
  end if;
  if p_id is null then
    insert into public.commercial_products(sku,name,nominal_weight_grams,price_per_kg,unit_price,currency,active,updated_by)
    values(upper(trim(p_data->>'sku')),trim(p_data->>'name'),nullif(p_data->>'nominal_weight_grams','')::integer,
      kg_price,package_price,'UYU',
      coalesce((p_data->>'active')::boolean,false),auth.uid()) returning id into result_id;
  else
    select version into current_version from public.commercial_products where id=p_id for update;
    if not found then raise exception 'Product not found' using errcode='P0002'; end if;
    if p_version is null or p_version<>current_version then raise exception 'Record changed' using errcode='40001'; end if;
    update public.commercial_products set sku=upper(trim(p_data->>'sku')),name=trim(p_data->>'name'),
      nominal_weight_grams=nullif(p_data->>'nominal_weight_grams','')::integer,
      price_per_kg=kg_price,unit_price=package_price,currency='UYU',
      active=coalesce((p_data->>'active')::boolean,false),updated_by=auth.uid(),updated_at=now(),version=version+1
      where id=p_id returning id into result_id;
  end if;
  return result_id;
end;
$$;

notify pgrst,'reload schema';
commit;
