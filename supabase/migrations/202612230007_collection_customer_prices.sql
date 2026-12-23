-- Cobranzas consulta los precios por cliente para su planilla, sin poder editarlos.
begin;
create function public.dispatch_collection_customer_prices() returns table(id uuid,name text,prices jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_access('collections.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select c.id,c.name,jsonb_build_object(
 'provolone_price_per_kg',p.provolone_price_per_kg::text,
 'parmesan_price_per_kg',p.parmesan_price_per_kg::text,
 'portion_price_per_package',p.portion_price_per_package::text)
 from public.dairy_customers c left join public.dairy_customer_prices p on p.customer_id=c.id
 order by c.name,c.id;
end;
$$;
revoke all on function public.dispatch_collection_customer_prices() from public,anon;
grant execute on function public.dispatch_collection_customer_prices() to authenticated;
notify pgrst,'reload schema';
commit;
