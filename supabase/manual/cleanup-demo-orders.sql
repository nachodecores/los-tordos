-- OPCIONAL. NO EJECUTADO EN SUPABASE. Retira SOLO la muestra LT-DEMO-20261119.
-- Incluye los movimientos que generaste al operar sus pedidos desde la app.
-- Conserva usuarios, invitaciones, auditoria de acceso y datos comerciales reales.
-- Si la muestra se mezclo con datos reales o perdio sus marcas, aborta todo.
-- No usar la app durante carga/limpieza. No ejecutar como migracion automatica.
begin;
select pg_advisory_xact_lock(19112026);
lock table public.commercial_products, public.commercial_customers, public.commercial_addresses,
 public.commercial_orders, public.commercial_order_items, public.commercial_order_events,
 public.commercial_stock_accounts, public.commercial_stock_movements in share row exclusive mode;
do $$
declare
 demo_product constant uuid := '19112026-0000-4000-8000-000000000001';
 customer_ids uuid[] := array['19112026-0000-4000-8000-000000000101','19112026-0000-4000-8000-000000000102','19112026-0000-4000-8000-000000000103']::uuid[];
 address_ids uuid[] := array['19112026-0000-4000-8000-000000000201','19112026-0000-4000-8000-000000000202','19112026-0000-4000-8000-000000000203']::uuid[];
 order_ids uuid[] := array['19112026-0000-4000-8000-000000000301','19112026-0000-4000-8000-000000000302','19112026-0000-4000-8000-000000000303','19112026-0000-4000-8000-000000000304']::uuid[];
begin
 -- Verificar marcas sobre todos los IDs existentes antes de borrar cualquiera.
 if exists(select 1 from public.commercial_products where id=demo_product and (sku<>'LT-DEMO-20261119' or name<>'[PRUEBA LT] Producto ficticio'))
  or exists(select 1 from public.commercial_customers where id=any(customer_ids) and (name not like '[PRUEBA LT] %' or phone not in ('+999000000001','+999000000002','+999000000003')))
  or exists(select 1 from public.commercial_addresses where id=any(address_ids) and (customer_id<>all(customer_ids) or address_text not like '[PRUEBA LT] %'))
  or exists(select 1 from public.commercial_orders where id=any(order_ids) and (idempotency_key not like 'lt-demo-20261119-order-%' or source_event_id is distinct from 'demo:lt:20261119:'||right(idempotency_key,1) or customer_id is null or customer_id<>all(customer_ids) or address_id is null or address_id<>all(address_ids))) then
  raise exception 'La muestra perdio sus marcas o hay IDs ocupados por otros datos. No se borro nada.';
 end if;
 if exists(select 1 from public.commercial_orders where id<>all(order_ids) and (customer_id=any(customer_ids) or address_id=any(address_ids)))
  or exists(select 1 from public.commercial_addresses where customer_id=any(customer_ids) and id<>all(address_ids))
  or exists(select 1 from public.commercial_order_items where (order_id=any(order_ids) and product_id<>demo_product) or (product_id=demo_product and order_id<>all(order_ids)))
  or exists(select 1 from public.commercial_stock_movements where (order_id=any(order_ids) and product_id<>demo_product) or (product_id=demo_product and order_id is not null and order_id<>all(order_ids))) then
  raise exception 'Hay relaciones entre la muestra y otros datos. Revisar manualmente; no se borro nada.';
 end if;
 delete from public.commercial_order_events where order_id=any(order_ids);
 delete from public.commercial_stock_movements where product_id=demo_product;
 delete from public.commercial_order_items where order_id=any(order_ids);
 delete from public.commercial_orders where id=any(order_ids);
 delete from public.commercial_stock_accounts where product_id=demo_product;
 delete from public.commercial_addresses where id=any(address_ids);
 delete from public.commercial_customers where id=any(customer_ids);
 delete from public.commercial_products where id=demo_product;
 raise notice 'Muestra retirada. Usuarios y datos ajenos a la muestra conservados. No se reiniciaron numeros de pedido.';
end $$;
commit;
