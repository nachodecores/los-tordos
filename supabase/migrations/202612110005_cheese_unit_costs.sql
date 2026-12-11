-- Estimacion por kg al peso de despacho. Solo lectura; no altera costos ni produccion.
begin;
create function public.commercial_dashboard_unit_costs(p_month date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 costs jsonb; weights jsonb; milk numeric; purchases numeric; other_cost numeric;
 provo numeric; parme numeric; kg numeric; equivalent_liters numeric;
 missing boolean;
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
 -- Normaliza la asignacion de leche para conservar exactamente el costo mensual real.
 return jsonb_build_object(
  'provolone_cost',case when not missing and provo>0 then round(milk*10.73/nullif(equivalent_liters,0)+other_cost/nullif(kg,0),2)::text end,
  'parmesan_cost',case when not missing and parme>0 then round(milk*12.02/nullif(equivalent_liters,0)+other_cost/nullif(kg,0),2)::text end,
  'average_cost',case when not missing then round((milk+other_cost)/nullif(kg,0),2)::text end,
  'estimated_production_kg',case when not missing then round(kg,3)::text end,
  'excluded_purchases',purchases::text,
  'partial',missing or (costs->>'missing_count')::integer>0,
  'provolone_liters_per_kg','10.73','parmesan_liters_per_kg','12.02'
 );
end;
$$;
revoke all on function public.commercial_dashboard_unit_costs(date) from public,anon;
grant execute on function public.commercial_dashboard_unit_costs(date) to authenticated;
notify pgrst,'reload schema';
commit;
