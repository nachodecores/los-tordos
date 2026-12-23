-- Regularizacion solicitada: entregados hasta el 16/12/2026 inclusive.
-- Ejecutar manualmente en Supabase SQL Editor. No afecta pedidos futuros ni no entregados.
-- No modifica cantidades, precios, entregas ni movimientos de stock.
begin;
with changed as (
 update public.dairy_dispatches
 set collected=true,collection_updated_at=now(),collection_updated_by=auth.uid(),
     updated_at=now(),version=version+1
 where deleted_at is null and delivered and not collected
   and dispatch_date<=date '2026-12-16'
 returning id,dispatch_date,version
), audit as (
 insert into public.access_audit(actor_id,action,details)
 select auth.uid(),'dispatch.collection_backfill',jsonb_build_object(
  'through_date','2026-12-16','source','manual_sql',
  'count',count(*),'dispatches',coalesce(jsonb_agg(jsonb_build_object('id',id,'date',dispatch_date,'version',version)),'[]'::jsonb)
 ) from changed
 returning id
)
select count(*) as pedidos_marcados_como_cobrados from changed;
commit;
