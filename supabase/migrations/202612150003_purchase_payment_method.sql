-- Forma de pago prevista. Elegir un medio no confirma un cobro.
begin;
alter table public.seller_purchases add column payment_method text
 check(payment_method in ('transfer','mercadopago'));
-- Compras históricas conservan null: no se infiere el medio usado.
alter function public.register_seller_purchase(uuid,uuid,jsonb) set schema private;
alter function private.register_seller_purchase(uuid,uuid,jsonb) rename to register_seller_purchase_items;
revoke all on function private.register_seller_purchase_items(uuid,uuid,jsonb) from public,anon,authenticated;
create function public.register_seller_purchase(p_key uuid,p_customer uuid,p_items jsonb,p_method text default 'transfer') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; previous_method text;
begin
 if not private.has_access('seller_clients.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_method is null or p_method not in ('transfer','mercadopago') then raise exception 'Invalid payment method' using errcode='22023'; end if;
 -- Retirar este bloqueo únicamente al implementar la creación y recuperación segura del link.
 if p_method='mercadopago' then raise exception 'Mercado Pago not configured' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('seller-purchase:'||p_key::text,0));
 select payment_method into previous_method from public.seller_purchases where id=p_key;
 if previous_method is not null and previous_method<>p_method then raise exception 'Request key already used' using errcode='22023'; end if;
 result:=private.register_seller_purchase_items(p_key,p_customer,p_items);
 update public.seller_purchases set payment_method=p_method where id=p_key;
 return result||jsonb_build_object('payment_method',p_method);
end;
$$;
revoke all on function public.register_seller_purchase(uuid,uuid,jsonb,text) from public,anon;
grant execute on function public.register_seller_purchase(uuid,uuid,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
