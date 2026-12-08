-- SOLO LECTURA. Ejecutar en SQL Editor de Supabase para revisar noviembre de 2026.
-- No corrige, borra ni valida ningun dato.
-- 1) Elaboraciones por fecha y total del mes. "Registros" > 1 permite detectar fechas repetidas.
select case when elaboration_date is null then 'TOTAL NOVIEMBRE' else to_char(elaboration_date,'DD/MM/YY') end as fecha,
 count(*) as registros,sum(milk_liters) as litros,sum(milk_liters)*18 as costo_a_18,
 count(*) filter(where creation_source='automatic') as automaticas
from public.production_batches
where deleted_at is null and elaboration_date>=date '2026-11-01' and elaboration_date<date '2026-12-01'
group by rollup(elaboration_date)
order by elaboration_date nulls last;

-- 2) Cantidad, tarifa, calculo sugerido y ajuste manual que usa Costos.
-- Ejecutar como propietario desde SQL Editor; no expone credenciales.
select quantity as litros,rate as precio_litro,suggested_amount as calculado,amount as mostrado,manual as ajuste_manual
from private.month_cost_rows(date '2026-11-01') where key='milk';

-- 3) Detalle de registros para identificar la diferencia sin modificarla.
select id,to_char(elaboration_date,'DD/MM/YY') as fecha,milk_liters as litros,creation_source as origen,comment as comentario
from public.production_batches
where deleted_at is null and elaboration_date>=date '2026-11-01' and elaboration_date<date '2026-12-01'
order by elaboration_date,created_at,id;
