-- Inventario personal: todos los productos por código, salvo Tambor en desarrollo.
-- No cambia productos, saldos ni movimientos.
begin;
create function public.seller_inventory() returns table(product_id uuid,product_name text,sku text,balance integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('stock.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.name,p.sku,coalesce(a.balance,0)
 from public.commercial_products p
 left join public.commercial_stock_accounts a on a.product_id=p.id and a.courier_id=auth.uid()
 where p.name !~* '\mtambor\M'
 order by p.sku,p.id;
end;
$$;
revoke all on function public.seller_inventory() from public,anon;
grant execute on function public.seller_inventory() to authenticated;
notify pgrst,'reload schema';
commit;
