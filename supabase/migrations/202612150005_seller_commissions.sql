-- Comisiones sólo para ventas nuevas. Las ventas anteriores quedan excluidas.
-- $100 por unidad de Fetas y $250 por Horma; devengamiento al confirmar el cobro.
begin;
lock table public.seller_sales in share row exclusive mode;
create table private.seller_commission_rates (
 product_id uuid primary key references public.commercial_products(id) on delete restrict,
 unit_amount numeric(12,2) not null check(unit_amount>=0),
 updated_at timestamptz not null default now()
);
alter table private.seller_commission_rates enable row level security;
revoke all on private.seller_commission_rates from public,anon,authenticated;
insert into private.seller_commission_rates(product_id,unit_amount)
 select id,case when name ~* '\m(fetas|discos)\M' then 100 else 250 end
 from public.commercial_products where name ~* '\m(fetas|discos|horma)\M';
alter table public.seller_sales add column commission_eligible boolean not null default false,
 add column commission_unit_amount numeric(12,2) check(commission_unit_amount>=0);
alter table public.seller_sales alter column commission_eligible set default true;

create table public.seller_commission_earnings (
 sale_id uuid primary key references public.seller_sales(id) on delete restrict,
 seller_id uuid not null references public.staff_profiles(id) on delete restrict,
 amount numeric(18,2) not null check(amount>0),
 earned_at timestamptz not null,
 created_at timestamptz not null default now()
);
create table public.seller_commission_payments (
 id uuid primary key default gen_random_uuid(),
 request_key uuid not null unique,
 seller_id uuid not null references public.staff_profiles(id) on delete restrict,
 amount numeric(18,2) not null check(amount>0),
 payment_date date not null,
 method text not null check(method in ('transfer','mercadopago','other')),
 reference text not null check(length(trim(reference)) between 1 and 500),
 actor_id uuid not null references public.staff_profiles(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index seller_earnings_seller_idx on public.seller_commission_earnings(seller_id,earned_at);
create index seller_payments_seller_idx on public.seller_commission_payments(seller_id,payment_date,created_at);
alter table public.seller_commission_earnings enable row level security;
alter table public.seller_commission_payments enable row level security;
revoke all on public.seller_commission_earnings,public.seller_commission_payments from public,anon,authenticated;
grant select on public.seller_commission_earnings,public.seller_commission_payments to authenticated;
create policy seller_earnings_read on public.seller_commission_earnings for select to authenticated
 using((select private.has_access('users.manage')) or (seller_id=(select auth.uid()) and (select private.has_access('stock.read'))));
create policy seller_payments_read on public.seller_commission_payments for select to authenticated
 using((select private.has_access('users.manage')) or (seller_id=(select auth.uid()) and (select private.has_access('stock.read'))));

create function private.snapshot_seller_commission() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 new.commission_eligible:=true;
 select unit_amount into new.commission_unit_amount from private.seller_commission_rates where product_id=new.product_id;
 return new;
end;
$$;
revoke all on function private.snapshot_seller_commission() from public,anon,authenticated;
create trigger seller_sale_commission_snapshot before insert on public.seller_sales
 for each row execute function private.snapshot_seller_commission();
create function private.earn_seller_commission() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.payment_status='paid' and new.commission_eligible and new.commission_unit_amount>0 then
  insert into public.seller_commission_earnings(sale_id,seller_id,amount,earned_at)
   values(new.id,new.seller_id,new.commission_unit_amount*new.package_count,new.paid_at) on conflict do nothing;
 end if;
 return new;
end;
$$;
revoke all on function private.earn_seller_commission() from public,anon,authenticated;
create trigger seller_sale_commission_earned after insert or update of payment_status on public.seller_sales
 for each row execute function private.earn_seller_commission();

create function public.seller_account_detail(p_seller uuid,p_sales_page integer default 1,p_payments_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; month_start date; month_end date; start_at timestamptz; end_at timestamptz;
 sales jsonb; payments jsonb; earned numeric; paid numeric; summary jsonb; payment_count bigint; missing_rates bigint;
begin
 if p_seller is null or not (private.has_access('users.manage') or (p_seller=auth.uid() and private.has_access('stock.read'))) then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_sales_page is null or p_payments_page is null or p_sales_page not between 1 and 100000 or p_payments_page not between 1 and 100000 then raise exception 'Invalid page' using errcode='22023'; end if;
 if not exists(select 1 from public.staff_profiles where id=p_seller) then raise exception 'Seller not found' using errcode='P0002'; end if;
 month_start:=date_trunc('month',now() at time zone 'America/Montevideo')::date;
 month_end:=(month_start+interval '1 month')::date;
 start_at:=month_start::timestamp at time zone 'America/Montevideo';
 end_at:=month_end::timestamp at time zone 'America/Montevideo';
 select jsonb_build_object('count',count(distinct coalesce(purchase_id,id)),
  'amount',coalesce(sum(total_amount),0)::text,
  'collected',coalesce(sum(total_amount) filter(where payment_status='paid'),0)::text,
  'delivered',coalesce(sum(total_amount) filter(where delivered_at is not null),0)::text)
 into summary from public.seller_sales where seller_id=p_seller and created_at>=start_at and created_at<end_at;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into sales from (
  select coalesce(purchase_id,id) as id,min(number) as number,min(created_at) as created_at,
   sum(total_amount)::text as amount,bool_and(payment_status='paid') as paid,bool_and(delivered_at is not null) as delivered,
   max(customer_name) as customer_name,
   jsonb_agg(jsonb_build_object('name',product_name,'units',package_count) order by product_name) as items
  from public.seller_sales where seller_id=p_seller and created_at>=start_at and created_at<end_at
  group by coalesce(purchase_id,id) order by created_at desc,id desc limit 20 offset (p_sales_page-1)*20
 ) r;
 select coalesce(sum(amount),0) into earned from public.seller_commission_earnings where seller_id=p_seller;
 select coalesce(sum(amount),0),count(*) into paid,payment_count from public.seller_commission_payments where seller_id=p_seller;
 select count(*) into missing_rates from public.seller_sales
  where seller_id=p_seller and commission_eligible and payment_status='paid' and commission_unit_amount is null;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.payment_date desc,r.created_at desc,r.id desc),'[]'::jsonb) into payments from (
  select m.id,m.amount::text,m.payment_date,m.method,m.reference,m.created_at,p.name as actor_name
  from public.seller_commission_payments m join public.staff_profiles p on p.id=m.actor_id
  where m.seller_id=p_seller order by m.payment_date desc,m.created_at desc,m.id desc limit 20 offset (p_payments_page-1)*20
 ) r;
 result:=jsonb_build_object('month',to_char(month_start,'YYYY-MM'),'today',(now() at time zone 'America/Montevideo')::date,
  'sales_summary',summary,'sales',sales,'sales_page',p_sales_page,
  'commissions',jsonb_build_object('earned',earned::text,'paid',paid::text,'balance',(earned-paid)::text,'missing_rates',missing_rates),
  'payments',payments,'payment_count',payment_count,'payments_page',p_payments_page);
 return result;
end;
$$;
revoke all on function public.seller_account_detail(uuid,integer,integer) from public,anon;
grant execute on function public.seller_account_detail(uuid,integer,integer) to authenticated;

create function public.record_seller_commission_payment(p_key uuid,p_seller uuid,p_amount text,p_date date,p_method text,p_reference text) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.seller_commission_payments; amount numeric; earned numeric; paid numeric; result_id uuid; note text;
begin
 if not private.has_access('users.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 note:=trim(p_reference);
 if p_key is null or p_seller is null or p_amount is null or p_amount !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$'
  or p_date is null or p_date>(now() at time zone 'America/Montevideo')::date
  or p_method is null or p_method not in ('transfer','mercadopago','other') or note is null or length(note) not between 1 and 500 then raise exception 'Invalid commission payment' using errcode='22023'; end if;
 amount:=p_amount::numeric;
 if amount<=0 then raise exception 'Invalid commission payment' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('seller-commission-payment:'||p_key::text,0));
 select * into previous from public.seller_commission_payments where request_key=p_key;
 if found then
  if previous.seller_id<>p_seller or previous.amount<>amount or previous.payment_date<>p_date or previous.method<>p_method or previous.reference<>note or previous.actor_id<>auth.uid() then raise exception 'Request key already used' using errcode='22023'; end if;
  return previous.id;
 end if;
 -- Serializa pagos simultáneos: no se puede liquidar dos veces el mismo saldo.
 perform pg_advisory_xact_lock(hashtextextended('seller-commission-balance:'||p_seller::text,0));
 if not exists(select 1 from public.staff_profiles where id=p_seller) then raise exception 'Seller not found' using errcode='P0002'; end if;
 select coalesce(sum(e.amount),0) into earned from public.seller_commission_earnings e where seller_id=p_seller;
 select coalesce(sum(m.amount),0) into paid from public.seller_commission_payments m where seller_id=p_seller;
 if amount>earned-paid then raise exception 'Payment exceeds commission balance' using errcode='23514'; end if;
 insert into public.seller_commission_payments(request_key,seller_id,amount,payment_date,method,reference,actor_id)
  values(p_key,p_seller,amount,p_date,p_method,note,auth.uid()) returning id into result_id;
 insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),p_seller,'seller_commission.paid',jsonb_build_object('payment_id',result_id,'amount',amount::text,'balance_before',(earned-paid)::text,'balance_after',(earned-paid-amount)::text));
 return result_id;
end;
$$;
revoke all on function public.record_seller_commission_payment(uuid,uuid,text,date,text,text) from public,anon;
grant execute on function public.record_seller_commission_payment(uuid,uuid,text,date,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
