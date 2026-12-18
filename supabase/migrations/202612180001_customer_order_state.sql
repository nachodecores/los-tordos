-- Un pedido abierto por cliente. Conserva los pedidos existentes sin modificarlos.
begin;
alter function public.register_seller_purchase(uuid,uuid,jsonb,text) set schema private;
alter function private.register_seller_purchase(uuid,uuid,jsonb,text) rename to register_settled_customer_purchase;
revoke all on function private.register_settled_customer_purchase(uuid,uuid,jsonb,text) from public,anon,authenticated;

create function public.register_seller_purchase(p_key uuid,p_customer uuid,p_items jsonb,p_method text default 'transfer') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_key is null or p_customer is null then raise exception 'Invalid purchase' using errcode='22023'; end if;
 -- Serializa altas del mismo cliente, incluso si las hacen vendedores distintos.
 perform pg_advisory_xact_lock(hashtextextended('customer-order:'||p_customer::text,0));
 -- Los reintentos se validan en la función original y no generan un segundo pedido.
 if not exists(select 1 from public.seller_purchases where id=p_key)
  and exists(select 1 from public.seller_sales where customer_id=p_customer
   and (payment_status='pending' or delivered_at is null)) then
  raise exception 'Customer has an open order' using errcode='P0001';
 end if;
 return private.register_settled_customer_purchase(p_key,p_customer,p_items,p_method);
end;
$$;
revoke all on function public.register_seller_purchase(uuid,uuid,jsonb,text) from public,anon;
grant execute on function public.register_seller_purchase(uuid,uuid,jsonb,text) to authenticated;
-- El alta de líneas sueltas queda interna: no puede eludir el control de la compra.
revoke all on function public.register_seller_sale(uuid,uuid,uuid,integer,integer,text) from public,anon,authenticated;
create index seller_sales_customer_open_idx on public.seller_sales(customer_id)
 where payment_status='pending' or delivered_at is null;
notify pgrst,'reload schema';
commit;
