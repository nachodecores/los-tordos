-- Reservas y entregas. Sin carga manual, cobros, comisiones ni envios de WhatsApp.
begin;

alter table public.commercial_order_events
 add column request_key uuid unique,
 add column request_hash text;
alter table public.commercial_stock_movements
 add column order_id uuid references public.commercial_orders(id) on delete restrict;
-- Sustituir solo las restricciones de tipo de movimiento de la migracion 007.
do $$ declare constraint_name text; begin
 for constraint_name in select conname from pg_constraint
  where conrelid='public.commercial_stock_movements'::regclass and contype='c'
   and pg_get_constraintdef(oid) like '%kind%' loop
  execute format('alter table public.commercial_stock_movements drop constraint %I',constraint_name);
 end loop;
end $$;
alter table public.commercial_stock_movements
 add constraint stock_movement_kind check(kind in ('entry','correction','delivery')),
 add constraint stock_movement_shape check(
  (kind='entry' and quantity>0 and delta=quantity and order_id is null)
  or (kind='correction' and balance_after=quantity and reason is not null and order_id is null)
  or (kind='delivery' and quantity>0 and delta=-quantity and order_id is not null));
create unique index stock_delivery_once on public.commercial_stock_movements(order_id,product_id) where kind='delivery';

-- Todas las operaciones nuevas comparten el bloqueo de cuenta usado por entradas/correcciones.
create function private.check_delivery_stock(p_order uuid,p_courier uuid) returns void
language plpgsql security definer set search_path='' as $$
declare line record; physical integer; committed bigint;
begin
 if not exists(select 1 from public.staff_profiles where id=p_courier and active and not onboarding_required and roles @> array['reparto']::text[]) then
  raise exception 'Active courier required' using errcode='22023';
 end if;
 if not exists(select 1 from public.commercial_order_items where order_id=p_order)
  or exists(select 1 from public.commercial_order_items where order_id=p_order and (unit_price is null or nominal_weight_grams is null)) then
  raise exception 'Incomplete order' using errcode='23514';
 end if;
 for line in select product_id,quantity from public.commercial_order_items where order_id=p_order order by product_id loop
  perform pg_advisory_xact_lock(hashtextextended('stock-account:'||p_courier::text||':'||line.product_id::text,0));
  select balance into physical from public.commercial_stock_accounts where courier_id=p_courier and product_id=line.product_id for update;
  select coalesce(sum(i.quantity),0) into committed
   from public.commercial_orders o join public.commercial_order_items i on i.order_id=o.id
   where o.status='confirmed' and o.delivery_status in ('reserved','out_for_delivery','failed')
    and o.assigned_to=p_courier and o.id<>p_order and i.product_id=line.product_id;
  if coalesce(physical,0)::bigint-committed<line.quantity then raise exception 'Insufficient available stock' using errcode='23514'; end if;
 end loop;
end $$;
revoke all on function private.check_delivery_stock(uuid,uuid) from public,anon,authenticated;

create function private.protect_committed_stock() returns trigger
language plpgsql security definer set search_path='' as $$
declare committed bigint;
begin
 select coalesce(sum(i.quantity),0) into committed
 from public.commercial_orders o join public.commercial_order_items i on i.order_id=o.id
 where o.status='confirmed' and o.delivery_status in ('reserved','out_for_delivery','failed')
  and o.assigned_to=new.courier_id and i.product_id=new.product_id;
 if new.balance<committed then raise exception 'Stock committed to reservations' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function private.protect_committed_stock() from public,anon,authenticated;
create trigger protect_committed_stock before insert or update on public.commercial_stock_accounts
 for each row execute function private.protect_committed_stock();

create function public.operate_commercial_delivery(p_key uuid,p_id uuid,p_version integer,p_action text,p_courier_id uuid default null,p_reason text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.commercial_orders; prior_event public.commercial_order_events;
 manager boolean; request_hash text; note text; target uuid; line record; stock public.commercial_stock_accounts;
begin
 manager:=private.has_access('deliveries.manage');
 if not manager and not private.has_access('deliveries.operate') then raise exception 'Forbidden' using errcode='42501'; end if;
 note:=nullif(trim(p_reason),'');
 if p_key is null or p_id is null or p_version is null or p_version<1 or p_action is null
  or p_action not in ('reserve','deliver','fail','release','reassign') or length(note)>1000
  or (p_action in ('fail','release','reassign') and note is null)
  or (p_action='reassign' and p_courier_id is null)
  or (p_action<>'reassign' and p_courier_id is not null) then raise exception 'Invalid operation' using errcode='22023'; end if;
 if p_action in ('release','reassign') and not manager then raise exception 'Forbidden' using errcode='42501'; end if;
 request_hash:=encode(sha256(convert_to(jsonb_build_object('id',p_id,'version',p_version,'action',p_action,'courier',p_courier_id,'reason',note)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('delivery-request:'||p_key::text,0));
 select * into prior_event from public.commercial_order_events where request_key=p_key;
 if found then
  if prior_event.actor_id<>auth.uid() or prior_event.request_hash<>request_hash then raise exception 'Request key already used' using errcode='22023'; end if;
  return prior_event.order_id;
 end if;
 select * into previous from public.commercial_orders where id=p_id for update;
 if not found then raise exception 'Order not found' using errcode='P0002'; end if;
 if previous.status<>'confirmed' then raise exception 'Confirmed order required' using errcode='23514'; end if;
 if previous.version<>p_version then raise exception 'Record changed' using errcode='40001'; end if;
 if p_action='reserve' then
  if previous.delivery_status<>'available' or previous.assigned_to is not null then raise exception 'Order not available' using errcode='23514'; end if;
  target:=auth.uid();
 elsif p_action='reassign' then
  if previous.delivery_status not in ('available','reserved','out_for_delivery','failed') then raise exception 'Order already delivered' using errcode='23514'; end if;
  target:=p_courier_id;
  if previous.assigned_to=target then raise exception 'Courier unchanged' using errcode='22023'; end if;
 else
  if previous.delivery_status not in ('reserved','out_for_delivery','failed') or previous.assigned_to is null then raise exception 'Reserved order required' using errcode='23514'; end if;
  if not manager and previous.assigned_to<>auth.uid() then raise exception 'Forbidden' using errcode='42501'; end if;
  target:=previous.assigned_to;
 end if;
 if p_action in ('reserve','reassign','deliver') then perform private.check_delivery_stock(p_id,target); end if;
 if p_action in ('reserve','reassign') then
  update public.commercial_orders set assigned_to=target,delivery_status='reserved',reserved_at=coalesce(reserved_at,now()),version=version+1,updated_at=now() where id=p_id;
 elsif p_action='release' then
  update public.commercial_orders set assigned_to=null,delivery_status='available',version=version+1,updated_at=now() where id=p_id;
 elsif p_action='fail' then
  -- Un intento fallido no reinicia el plazo ni libera mercaderia comprometida.
  update public.commercial_orders set delivery_status='reserved',version=version+1,updated_at=now() where id=p_id;
 else
  if previous.payment_status<>'not_due' then raise exception 'Unexpected payment status' using errcode='23514'; end if;
  update public.commercial_orders set delivery_status='delivered',delivered_at=now(),payment_status='pending',version=version+1,updated_at=now() where id=p_id;
  for line in select * from public.commercial_order_items where order_id=p_id order by product_id loop
   select * into stock from public.commercial_stock_accounts where courier_id=target and product_id=line.product_id for update;
   update public.commercial_stock_accounts set balance=balance-line.quantity,version=version+1,updated_at=now() where courier_id=target and product_id=line.product_id;
   insert into public.commercial_stock_movements(request_key,request_hash,courier_id,product_id,kind,quantity,delta,balance_before,balance_after,reason,actor_id,order_id)
   values(gen_random_uuid(),request_hash,target,line.product_id,'delivery',line.quantity,-line.quantity,stock.balance,stock.balance-line.quantity,'Entrega de pedido',auth.uid(),p_id);
  end loop;
 end if;
 insert into public.commercial_order_events(order_id,event_type,actor_type,actor_id,request_key,request_hash,details)
 values(p_id,'delivery.'||p_action,'staff',auth.uid(),p_key,request_hash,jsonb_build_object('previous_courier',previous.assigned_to,'courier',case when p_action='release' then null else target end,'reason',note,'previous_reserved_at',previous.reserved_at,'version',previous.version+1));
 return p_id;
end $$;
revoke all on function public.operate_commercial_delivery(uuid,uuid,integer,text,uuid,text) from public,anon;
grant execute on function public.operate_commercial_delivery(uuid,uuid,integer,text,uuid,text) to authenticated;

-- Lecturas acotadas: reparto ve disponibles y propios; los contactos solo tras reservar.
create function public.commercial_delivery_orders(p_id uuid default null,p_page integer default 1,p_filter text default 'all')
returns table(id uuid,number text,delivery_status text,payment_status text,version integer,recipient_name text,recipient_phone text,
 delivery_address_text text,latitude numeric,longitude numeric,assigned_to uuid,courier_name text,confirmed_at timestamptz,
 reserved_at timestamptz,delivered_at timestamptz,total_text text,items jsonb,total_count bigint)
language plpgsql stable security definer set search_path='' as $$
declare manager boolean;
begin
 manager:=private.has_access('deliveries.manage');
 if not manager and not private.has_access('deliveries.operate') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_page is null or p_page<1 or p_page>100000 then raise exception 'Invalid page' using errcode='22023'; end if;
 if p_filter is null or p_filter not in ('all','available','reserved','delivered') then raise exception 'Invalid filter' using errcode='22023'; end if;
 return query select o.id,o.number::text,o.delivery_status,o.payment_status,o.version,o.recipient_name,
  case when manager or o.assigned_to=auth.uid() then o.recipient_phone end,
  o.delivery_address_text,o.latitude,o.longitude,o.assigned_to,p.name,o.confirmed_at,o.reserved_at,o.delivered_at,
  case when manager then (select sum(i.line_total)::text from public.commercial_order_items i where i.order_id=o.id) end,
  (select coalesce(jsonb_agg(jsonb_build_object('product_id',i.product_id,'name',i.product_name,'quantity',i.quantity) order by i.id),'[]'::jsonb) from public.commercial_order_items i where i.order_id=o.id),count(*) over()
 from public.commercial_orders o left join public.staff_profiles p on p.id=o.assigned_to
 where o.status='confirmed' and (p_id is null or o.id=p_id)
  and (manager or o.delivery_status='available' or o.assigned_to=auth.uid())
  and (p_filter='all' or o.delivery_status=p_filter or (p_filter='reserved' and o.delivery_status in ('out_for_delivery','failed')))
 order by o.confirmed_at,o.id limit 25 offset ((p_page-1)*25);
end $$;
create function public.commercial_delivery_history(p_id uuid)
returns table(id bigint,event_type text,actor_name text,occurred_at timestamptz,details jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('deliveries.manage') and not (
  private.has_access('deliveries.operate') and exists(select 1 from public.commercial_orders where commercial_orders.id=p_id and status='confirmed' and assigned_to=auth.uid())
 ) then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select e.id,e.event_type,p.name,e.occurred_at,e.details
 from public.commercial_order_events e left join public.staff_profiles p on p.id=e.actor_id
 where e.order_id=p_id and e.event_type like 'delivery.%' order by e.occurred_at,e.id;
end $$;
revoke all on function public.commercial_delivery_orders(uuid,integer,text),public.commercial_delivery_history(uuid) from public,anon;
grant execute on function public.commercial_delivery_orders(uuid,integer,text),public.commercial_delivery_history(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
