-- Ejecutar DESPUES de 202612050002_automatic_production.sql en Supabase SQL Editor.
-- Activa desde HOY en Uruguay; no rellena el historial anterior.
begin;
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
update private.standard_production_schedule set enabled=true,
 starts_on=coalesce(starts_on,(now() at time zone 'America/Montevideo')::date),
 processed_until=coalesce(processed_until,(now() at time zone 'America/Montevideo')::date-1)
 where singleton;
-- Cada hora a los 5 minutos. Primera comprobacion tras el cierre: 00:05 de Uruguay.
-- Recupera ejecuciones fallidas posteriores a la activacion sin duplicar registros.
select cron.schedule('los-tordos-standard-production','5 * * * *','select private.run_standard_production();');
commit;
-- Comprobar activacion:
select jobname,schedule,active from cron.job where jobname='los-tordos-standard-production';
-- Para pausar sin borrar registros (ejecutar aparte si fuera necesario):
-- update private.standard_production_schedule set enabled=false where singleton;