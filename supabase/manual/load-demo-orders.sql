-- OPCIONAL. NO EJECUTADO EN SUPABASE. Solo para probar antes de integrar WhatsApp.
-- Requiere migraciones hasta 202611190001_order_deliveries.sql.
-- Cambiar demo_courier_email por una cuenta activa de Reparto de prueba,
-- con onboarding completado y nombre que incluya "prueba". No crea usuarios Auth.
-- No usar la app durante carga/limpieza. No ejecutar como migracion automatica.
begin;
select pg_advisory_xact_lock(19112026);
lock table public.commercial_products, public.commercial_customers, public.commercial_addresses,
 public.commercial_orders, public.commercial_order_items, public.commercial_order_events,
 public.commercial_stock_accounts, public.commercial_stock_movements in share row exclusive mode;
do $$
declare
 demo_courier_email text := 'ignaciodecores@proton.me';
 -- Dejar null si existe un unico administrador activo; si hay varios, indicar su correo.
 demo_admin_email text := null;
 demo_product constant uuid := '19112026-0000-4000-8000-000000000001';
 customer_ids uuid[] := array['19112026-0000-4000-8000-000000000101','19112026-0000-4000-8000-000000000102','19112026-0000-4000-8000-000000000103']::uuid[];
 address_ids uuid[] := array['19112026-0000-4000-8000-000000000201','19112026-0000-4000-8000-000000000202','19112026-0000-4000-8000-000000000203']::uuid[];
 order_ids uuid[] := array['19112026-0000-4000-8000-000000000301','19112026-0000-4000-8000-000000000302','19112026-0000-4000-8000-000000000303','19112026-0000-4000-8000-000000000304']::uuid[];
 demo_courier uuid; demo_admin uuid; n integer; customer_index integer;
 quantities integer[] := array[2,1,3,2];
begin
 if demo_courier_email='CAMBIAR_CORREO_REPARTIDOR_DE_PRUEBA' then
  raise exception 'Completar demo_courier_email con el correo de la cuenta de Reparto de prueba.';
 end if;
 select id into demo_courier from public.staff_profiles
  where email=lower(trim(demo_courier_email)) and active and not onboarding_required
   and roles @> array['reparto']::text[] and not (roles && array['admin','cobranzas']::text[])
   and lower(name) like '%prueba%';
 if demo_courier is null then raise exception 'Se requiere una cuenta activa solo de Reparto, con nombre que incluya prueba y acceso completado. No se modificaron usuarios.'; end if;
 select count(*) into n from public.staff_profiles where active and not onboarding_required
  and roles @> array['admin']::text[] and (demo_admin_email is null or email=lower(trim(demo_admin_email)));
 if n<>1 then raise exception 'Indicar demo_admin_email: debe identificar un administrador activo con acceso completado.'; end if;
 select id into demo_admin from public.staff_profiles where active and not onboarding_required
  and roles @> array['admin']::text[] and (demo_admin_email is null or email=lower(trim(demo_admin_email)));

 -- No reiniciar una prueba ya cargada ni apropiarse de IDs existentes.
 if exists(select 1 from public.commercial_products where id=demo_product) then
  if exists(select 1 from public.commercial_products where id=demo_product and sku='LT-DEMO-20261119' and name='[PRUEBA LT] Producto ficticio')
   and (select count(*) from public.commercial_customers where id=any(customer_ids) and name like '[PRUEBA LT] %' and phone like '+99900000000%')=3
   and (select count(*) from public.commercial_addresses where id=any(address_ids) and customer_id=any(customer_ids) and address_text like '[PRUEBA LT] %')=3
   and (select count(*) from public.commercial_orders where id=any(order_ids) and idempotency_key like 'lt-demo-20261119-order-%')=4 then
   raise notice 'La muestra ya existe. No se restauraron saldos ni estados. Para repetirla, ejecutar primero la limpieza.';
   return;
  end if;
  raise exception 'IDs de prueba ocupados o muestra incompleta. Revisar antes de cargar; no se sobrescribe nada.';
 end if;
 if exists(select 1 from public.commercial_products where sku='LT-DEMO-20261119')
  or exists(select 1 from public.commercial_customers where id=any(customer_ids) or phone in ('+999000000001','+999000000002','+999000000003'))
  or exists(select 1 from public.commercial_addresses where id=any(address_ids))
  or exists(select 1 from public.commercial_orders where id=any(order_ids) or idempotency_key like 'lt-demo-20261119-order-%' or source_event_id like 'demo:lt:20261119:%') then
  raise exception 'Hay identificadores de prueba ocupados. No se sobrescribio ningun registro.';
 end if;
 if exists(select 1 from public.commercial_orders where assigned_to=demo_courier) then
  raise exception 'La cuenta de prueba ya tiene pedidos ajenos a esta muestra. Revisar antes de cargar.';
 end if;

 -- Precio/peso exclusivamente ficticios. Inactivo para ventas reales.
 insert into public.commercial_products(id,sku,name,nominal_weight_grams,unit_price,active,updated_by)
 values(demo_product,'LT-DEMO-20261119','[PRUEBA LT] Producto ficticio',100,10,false,demo_admin);
 for n in 1..3 loop
  insert into public.commercial_customers(id,name,phone,updated_by)
   values(customer_ids[n],'[PRUEBA LT] Cliente '||n,'+99900000000'||n,demo_admin);
  insert into public.commercial_addresses(id,customer_id,address_text,latitude,longitude,location_verified_at,notes,updated_by)
   values(address_ids[n],customer_ids[n],'[PRUEBA LT] Domicilio ficticio '||n||', Montevideo',
    -34.900000+n*0.001,-56.160000,now(),'[PRUEBA LT] No contactar ni realizar entregas. Ubicacion simulada, sin validar cobertura real.',demo_admin);
 end loop;
 insert into public.commercial_stock_accounts(courier_id,product_id,balance)
  values(demo_courier,demo_product,12);
 insert into public.commercial_stock_movements(request_key,request_hash,courier_id,product_id,kind,quantity,delta,balance_before,balance_after,reason,actor_id,occurred_at)
  values(gen_random_uuid(),'lt-demo-20261119-initial',demo_courier,demo_product,'entry',12,12,0,12,'[PRUEBA LT] Carga ficticia inicial',demo_admin,now()-interval '2 days');
 for n in 1..4 loop
  customer_index:=case when n=4 then 1 else n end;
  insert into public.commercial_orders(id,idempotency_key,source,source_event_id,customer_id,address_id,status,delivery_status,payment_status,
   recipient_name,recipient_phone,delivery_address_text,latitude,longitude,coverage_status,coverage_checked_at,assigned_to,confirmed_at,reserved_at,delivered_at,version)
   select order_ids[n],'lt-demo-20261119-order-'||n,'whatsapp','demo:lt:20261119:'||n,c.id,a.id,'confirmed',
    case when n<=2 then 'available' when n=3 then 'reserved' else 'delivered' end,
    case when n=4 then 'pending' else 'not_due' end,c.name,c.phone,a.address_text,a.latitude,a.longitude,'covered',now(),
    case when n>=3 then demo_courier end,now()-interval '1 day',case when n>=3 then now()-interval '2 hours' end,
    case when n=4 then now()-interval '1 hour' end,case when n<=2 then 1 when n=3 then 2 else 3 end
   from public.commercial_customers c join public.commercial_addresses a on a.customer_id=c.id
   where c.id=customer_ids[customer_index];
  insert into public.commercial_order_items(order_id,product_id,product_name,nominal_weight_grams,quantity,unit_price)
   values(order_ids[n],demo_product,'[PRUEBA LT] Producto ficticio',100,quantities[n],10);
  insert into public.commercial_order_events(order_id,event_type,actor_type,actor_id,occurred_at,details)
   values(order_ids[n],'demo.created','system',demo_admin,now()-interval '1 day',jsonb_build_object('demo_batch','lt-demo-20261119','note','Pedido ficticio: no proviene de un mensaje real. Cobertura simulada.'));
  if n>=3 then
   insert into public.commercial_order_events(order_id,event_type,actor_type,actor_id,occurred_at,details)
    values(order_ids[n],'delivery.reassign','system',demo_admin,now()-interval '2 hours',jsonb_build_object('demo_batch','lt-demo-20261119','courier',demo_courier,'reason','[PRUEBA LT] Reserva simulada'));
  end if;
 end loop;
 update public.commercial_stock_accounts set balance=10,version=2,updated_at=now() where courier_id=demo_courier and product_id=demo_product;
 insert into public.commercial_stock_movements(request_key,request_hash,courier_id,product_id,kind,quantity,delta,balance_before,balance_after,reason,actor_id,order_id,occurred_at)
  values(gen_random_uuid(),'lt-demo-20261119-delivery',demo_courier,demo_product,'delivery',2,-2,12,10,'[PRUEBA LT] Entrega simulada',demo_admin,order_ids[4],now()-interval '1 hour');
 insert into public.commercial_order_events(order_id,event_type,actor_type,actor_id,occurred_at,details)
  values(order_ids[4],'delivery.deliver','system',demo_admin,now()-interval '1 hour',jsonb_build_object('demo_batch','lt-demo-20261119','reason','[PRUEBA LT] Entrega simulada, pendiente de cobro ficticio'));
 raise notice 'Muestra creada: 3 clientes, 4 pedidos, 10 paquetes fisicos (3 comprometidos y 7 disponibles). No se crearon usuarios ni se enviaron mensajes.';
end $$;
commit;
