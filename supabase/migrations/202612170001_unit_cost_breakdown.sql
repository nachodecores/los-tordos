-- Desglose del costo por kg del mes. Mantiene los totales y criterios existentes.
begin;
alter function public.commercial_dashboard_unit_costs(date) set schema private;
alter function private.commercial_dashboard_unit_costs(date) rename to dashboard_unit_costs_base;
revoke all on function private.dashboard_unit_costs_base(date) from public,anon,authenticated;
create function public.commercial_dashboard_unit_costs(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare base jsonb; costs jsonb; weights jsonb; provo numeric; parme numeric; kg numeric; liters numeric; missing boolean; components jsonb;
begin
 -- La función base valida permisos y el mes antes de consultar el desglose.
 base:=private.dashboard_unit_costs_base(p_month);
 costs:=public.get_monthly_costs(p_month);
 weights:=public.commercial_dashboard_historical_weights();
 select coalesce(sum(provolone_count),0)*coalesce((weights->>'provolone_average_kg')::numeric,0),
  coalesce(sum(parmesan_count),0)*coalesce((weights->>'parmesan_average_kg')::numeric,0),
  (coalesce(sum(provolone_count),0)>0 and weights->>'provolone_average_kg' is null)
   or (coalesce(sum(parmesan_count),0)>0 and weights->>'parmesan_average_kg' is null)
 into provo,parme,missing from public.production_batches
 where deleted_at is null and elaboration_date>=p_month and elaboration_date<p_month+interval '1 month';
 kg:=provo+parme;liters:=provo*10.73+parme*12.02;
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
  'provolone_cost',case when not missing and provo>0 then round(case when key='milk' then amount*10.73/nullif(liters,0) else amount/nullif(kg,0) end,6)::text end,
  'parmesan_cost',case when not missing and parme>0 then round(case when key='milk' then amount*12.02/nullif(liters,0) else amount/nullif(kg,0) end,6)::text end,
  'average_cost',case when not missing then round(amount/nullif(kg,0),6)::text end
 ) order by position,key),'[]'::jsonb) into components from grouped;
 return base||jsonb_build_object('components',components,'month',to_char(p_month,'YYYY-MM'));
end;
$$;
revoke all on function public.commercial_dashboard_unit_costs(date) from public,anon;
grant execute on function public.commercial_dashboard_unit_costs(date) to authenticated;
notify pgrst,'reload schema';
commit;
