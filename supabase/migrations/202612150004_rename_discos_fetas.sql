-- Cambio de denominación. Conserva códigos, cantidades, importes y referencias.
begin;
lock table public.commercial_products,public.seller_sales,public.commercial_order_items in share row exclusive mode;
insert into public.access_audit(action,details)
 select 'product.renamed',jsonb_build_object('product_id',id,'previous_name',name,'name',regexp_replace(name,'\mdiscos\M','Fetas','gi'))
 from public.commercial_products where name ~* '\mdiscos\M';
update public.commercial_products set name=regexp_replace(name,'\mdiscos\M','Fetas','gi'),version=version+1,updated_at=now()
 where name ~* '\mdiscos\M';
-- Actualiza sólo el rótulo visible de las ventas y pedidos históricos.
update public.seller_sales set product_name=regexp_replace(product_name,'\mdiscos\M','Fetas','gi')
 where product_name ~* '\mdiscos\M';
update public.commercial_order_items set product_name=regexp_replace(product_name,'\mdiscos\M','Fetas','gi')
 where product_name ~* '\mdiscos\M';
notify pgrst,'reload schema';
commit;
