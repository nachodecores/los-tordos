-- Cuenta corriente: comisiones cobradas (+), pagos registrados (-) y saldo acumulado.
-- Sólo lectura; no altera ventas ni liquidaciones existentes.
begin;
create function public.seller_commission_statement(p_seller uuid,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare movements jsonb; earned numeric; paid numeric; missing bigint; total bigint;
begin
 if p_seller is null or not (private.has_access('users.manage') or (p_seller=auth.uid() and private.has_access('stock.read'))) then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_page is null or p_page not between 1 and 100000 then raise exception 'Invalid page' using errcode='22023'; end if;
 if not exists(select 1 from public.staff_profiles where id=p_seller) then raise exception 'Seller not found' using errcode='P0002'; end if;
 select coalesce(sum(amount),0) into earned from public.seller_commission_earnings where seller_id=p_seller;
 select coalesce(sum(amount),0) into paid from public.seller_commission_payments where seller_id=p_seller;
 select count(*) into missing from public.seller_sales where seller_id=p_seller and commission_eligible and payment_status='paid' and commission_unit_amount is null;
 with entries as (
  select 'sale:'||coalesce(s.purchase_id,s.id)::text as id,'commission'::text as kind,
   min(e.created_at) as occurred_at,min(e.earned_at at time zone 'America/Montevideo')::date as effective_date,
   sum(e.amount) as delta,min(s.number) as sale_number,max(s.customer_name) as customer_name,
   jsonb_agg(jsonb_build_object('name',s.product_name,'units',s.package_count,'commission',e.amount::text) order by s.product_name) as items,
   null::text as reference,null::text as actor_name
  from public.seller_commission_earnings e join public.seller_sales s on s.id=e.sale_id
  where e.seller_id=p_seller group by coalesce(s.purchase_id,s.id)
  union all
  select 'payment:'||m.id::text,'payment',m.created_at,m.payment_date,-m.amount,null::bigint,null::text,null::jsonb,m.reference,p.name
  from public.seller_commission_payments m join public.staff_profiles p on p.id=m.actor_id where m.seller_id=p_seller
 ), running as (
  select *,sum(delta) over(order by occurred_at,kind,id rows between unbounded preceding and current row) as balance,
   count(*) over() as entry_count from entries
 ), paged as (
  select id,kind,occurred_at,effective_date,delta::text as amount,balance::text as balance,sale_number,customer_name,items,reference,actor_name,entry_count
  from running order by occurred_at desc,kind desc,id desc limit 20 offset (p_page-1)*20
 ) select coalesce(jsonb_agg(to_jsonb(paged) order by occurred_at desc,kind desc,id desc),'[]'::jsonb),coalesce(max(entry_count),0) into movements,total from paged;
 -- El contador sigue disponible aunque se solicite una página vacía.
 if total=0 then
  select (select count(distinct coalesce(s.purchase_id,s.id)) from public.seller_commission_earnings e join public.seller_sales s on s.id=e.sale_id where e.seller_id=p_seller)
   +(select count(*) from public.seller_commission_payments where seller_id=p_seller) into total;
 end if;
 return jsonb_build_object('balance',(earned-paid)::text,'earned',earned::text,'paid',paid::text,'missing_rates',missing,'movements',movements,'total_count',total,'page',p_page);
end;
$$;
revoke all on function public.seller_commission_statement(uuid,integer) from public,anon;
grant execute on function public.seller_commission_statement(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
