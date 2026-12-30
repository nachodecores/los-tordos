-- Lecturas resumidas para la app. No modifica datos ni criterios comerciales.
begin;
create function public.seller_account_summary(p_seller uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare earned numeric; paid numeric; missing bigint; commissions jsonb;
begin
 if p_seller is null or not(private.has_access('users.manage') or(p_seller=auth.uid() and private.has_access('stock.read'))) then raise exception 'Forbidden' using errcode='42501'; end if;
 if not exists(select 1 from public.staff_profiles where id=p_seller) then raise exception 'Seller not found' using errcode='P0002'; end if;
 select coalesce(sum(amount),0) into earned from public.seller_commission_earnings where seller_id=p_seller;
 select coalesce(sum(amount),0) into paid from public.seller_commission_payments where seller_id=p_seller;
 select count(*) into missing from public.seller_sales where seller_id=p_seller and commission_eligible and payment_status='paid' and commission_unit_amount is null;
 commissions:=jsonb_build_object('earned',earned::text,'paid',paid::text,'balance',(earned-paid)::text,'missing_rates',missing);
 return commissions||jsonb_build_object('today',(now() at time zone 'America/Montevideo')::date,'commissions',commissions);
end;
$$;
create function public.seller_stock_balances(p_seller uuid)
returns table(courier_id uuid,courier_name text,courier_active boolean,product_id uuid,product_name text,sku text,balance integer,version integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_seller is null or not(private.has_access('stock.manage') or(p_seller=auth.uid() and private.has_access('stock.read'))) then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select a.courier_id,p.name,p.active,a.product_id,c.name,c.sku,a.balance,a.version
 from public.commercial_stock_accounts a join public.staff_profiles p on p.id=a.courier_id
 join public.commercial_products c on c.id=a.product_id where a.courier_id=p_seller order by c.sku,c.id;
end;
$$;
create function public.search_sale_customers(p_query text) returns table(id uuid,name text,phone text)
language plpgsql stable security definer set search_path='' as $$
declare term text; digits text;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_query is null or length(p_query)>100 then raise exception 'Invalid query' using errcode='22023'; end if;
 term:=translate(lower(trim(p_query)),'áéíóúüñ','aeiouun');
 if term='' then return; end if;
 digits:=case when p_query ~ '^[+0-9[:space:]()-]+$' then regexp_replace(p_query,'[^0-9]','','g') else '' end;
 if digits like '09%' then digits:='598'||substr(digits,2); end if;
 return query select c.id,c.name,c.phone from public.commercial_customers c
 where c.deleted_at is null and(position(term in translate(lower(c.name),'áéíóúüñ','aeiouun'))>0 or(digits<>'' and position(digits in c.phone)>0))
 order by c.name,c.id limit 20;
end;
$$;
revoke all on function public.seller_account_summary(uuid),public.seller_stock_balances(uuid),public.search_sale_customers(text) from public,anon;
grant execute on function public.seller_account_summary(uuid),public.seller_stock_balances(uuid),public.search_sale_customers(text) to authenticated;
create or replace function public.commercial_dashboard_unit_costs(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 costs jsonb; weights jsonb; milk numeric; purchases numeric; other_cost numeric;
 provo numeric; parme numeric; kg numeric; equivalent_liters numeric;
 missing boolean; components jsonb;
begin
 if not private.has_access('costs.manage') or not private.has_access('production.manage')
  or not private.has_access('dairy_customers.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 then raise exception 'Invalid month' using errcode='22023'; end if;
 costs:=public.get_monthly_costs(p_month);
 weights:=public.commercial_dashboard_historical_weights();
 select (r->>'amount')::numeric into milk from jsonb_array_elements(costs->'rows') r where r->>'key'='milk';
 select (r->>'amount')::numeric into purchases from jsonb_array_elements(costs->'rows') r where r->>'key'='purchases';
 select
  coalesce(sum(provolone_count),0)*coalesce((weights->>'provolone_average_kg')::numeric,0),
  coalesce(sum(parmesan_count),0)*coalesce((weights->>'parmesan_average_kg')::numeric,0),
  (coalesce(sum(provolone_count),0)>0 and weights->>'provolone_average_kg' is null)
   or (coalesce(sum(parmesan_count),0)>0 and weights->>'parmesan_average_kg' is null)
 into provo,parme,missing from public.production_batches
 where deleted_at is null and elaboration_date>=p_month and elaboration_date<p_month+interval '1 month';
 kg:=provo+parme;
 equivalent_liters:=provo*10.73+parme*12.02;
 other_cost:=(costs->>'total')::numeric-milk-coalesce(purchases,0);
 with source as (
  select r->>'key' as key,r->>'label' as label,(r->>'amount')::numeric as amount,
   coalesce((r->>'sort_order')::integer,0) as position
  from jsonb_array_elements(costs->'rows') r where r->>'key'<>'purchases'
 ), labeled as (
  select case key when 'assistant' then 'labor' when 'cheesemaker' then 'labor'
    when 'electricity' then 'energy' when 'gas' then 'energy'
    when 'supplies' then 'supplies_group' when 'packaging' then 'supplies_group'
    when 'maintenance' then 'maintenance_other' when 'other' then 'maintenance_other' else key end as key,
   case when key in ('assistant','cheesemaker') then 'Mano de obra'
    when key in ('electricity','gas') then 'Energía'
    when key in ('supplies','packaging') then 'Insumos varios'
    when key in ('maintenance','other') then 'Mantenimiento y otros gastos' else label end as label,
   amount,position from source
 ), grouped as (
  select key,label,case when count(amount)=count(*) then sum(amount) end as amount,min(position) as position
  from labeled group by key,label
 ) select coalesce(jsonb_agg(jsonb_build_object('key',key,'label',label,'monthly_amount',amount::text,
  'provolone_cost',case when not missing and provo>0 then round(case when key='milk' then amount*10.73/nullif(equivalent_liters,0) else amount/nullif(kg,0) end,6)::text end,
  'parmesan_cost',case when not missing and parme>0 then round(case when key='milk' then amount*12.02/nullif(equivalent_liters,0) else amount/nullif(kg,0) end,6)::text end,
  'average_cost',case when not missing then round(amount/nullif(kg,0),6)::text end
 ) order by position,key),'[]'::jsonb) into components from grouped;
 -- Normaliza la asignacion de leche para conservar exactamente el costo mensual real.
 return jsonb_build_object(
  'provolone_cost',case when not missing and provo>0 then round(milk*10.73/nullif(equivalent_liters,0)+other_cost/nullif(kg,0),2)::text end,
  'parmesan_cost',case when not missing and parme>0 then round(milk*12.02/nullif(equivalent_liters,0)+other_cost/nullif(kg,0),2)::text end,
  'average_cost',case when not missing then round((milk+other_cost)/nullif(kg,0),2)::text end,
  'estimated_production_kg',case when not missing then round(kg,3)::text end,
  'excluded_purchases',purchases::text,
  'partial',missing or (costs->>'missing_count')::integer>0,
  'provolone_liters_per_kg','10.73','parmesan_liters_per_kg','12.02',
  'components',components,'month',to_char(p_month,'YYYY-MM')
 );
end;
$$;
notify pgrst,'reload schema';
commit;
