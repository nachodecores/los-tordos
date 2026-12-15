-- Entrega de mercadería al vendedor: suma unidades a su cuenta corriente.
-- Cada entrega se registra completa o no se registra; los reintentos no duplican stock.
begin;
create table private.seller_stock_receipts (
 id uuid primary key,
 seller_id uuid not null references public.staff_profiles(id) on delete restrict,
 actor_id uuid not null references public.staff_profiles(id) on delete restrict,
 request_data jsonb not null,
 created_at timestamptz not null default now()
);
alter table private.seller_stock_receipts enable row level security;
revoke all on private.seller_stock_receipts from public,anon,authenticated;
create function public.receive_seller_stock(p_key uuid,p_seller uuid,p_items jsonb,p_reason text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare previous private.seller_stock_receipts; item jsonb; normalized jsonb; request jsonb; current_version integer; balances jsonb; note text;
begin
 if not private.has_access('stock.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 note:=nullif(trim(p_reason),'');
 if p_key is null or p_seller is null or p_items is null or jsonb_typeof(p_items)<>'array' or length(note)>1000 then raise exception 'Invalid stock receipt' using errcode='22023'; end if;
 if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Invalid stock receipt' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(item)<>'object' or item-array['product_id','quantity']::text[]<>'{}'::jsonb
   or coalesce(item->>'product_id','')='' or coalesce(item->>'quantity','')!~'^[1-9][0-9]*$' then raise exception 'Invalid receipt item' using errcode='22023'; end if;
 end loop;
 if (select count(distinct (value->>'product_id')::uuid) from jsonb_array_elements(p_items))<>jsonb_array_length(p_items) then raise exception 'Duplicate product' using errcode='22023'; end if;
 select jsonb_agg(value order by (value->>'product_id')::uuid) into normalized from jsonb_array_elements(p_items);
 request:=jsonb_build_object('seller',p_seller,'items',normalized,'reason',note);
 perform pg_advisory_xact_lock(hashtextextended('seller-stock-receipt:'||p_key::text,0));
 select * into previous from private.seller_stock_receipts where id=p_key;
 if found then
  if previous.actor_id<>auth.uid() or previous.request_data<>request then raise exception 'Request key already used' using errcode='22023'; end if;
 else
  insert into private.seller_stock_receipts(id,seller_id,actor_id,request_data) values(p_key,p_seller,auth.uid(),request);
  for item in select value from jsonb_array_elements(normalized) loop
   perform pg_advisory_xact_lock(hashtextextended('stock-account:'||p_seller::text||':'||((item->>'product_id')::uuid)::text,0));
   select version into current_version from public.commercial_stock_accounts where courier_id=p_seller and product_id=(item->>'product_id')::uuid for update;
   perform public.record_commercial_stock(gen_random_uuid(),p_seller,(item->>'product_id')::uuid,'entry',(item->>'quantity')::integer,current_version,
    'Entrega de mercadería'||case when note is null then '' else ' · '||note end);
  end loop;
  insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),p_seller,'seller_stock.received',jsonb_build_object('receipt_id',p_key,'items',normalized));
 end if;
 select coalesce(jsonb_agg(to_jsonb(a) order by a.product_id),'[]'::jsonb) into balances
 from public.commercial_stock_accounts a where a.courier_id=p_seller
  and a.product_id in(select (value->>'product_id')::uuid from jsonb_array_elements(normalized));
 return jsonb_build_object('receipt_id',p_key,'accounts',balances);
end;
$$;
revoke all on function public.receive_seller_stock(uuid,uuid,jsonb,text) from public,anon;
grant execute on function public.receive_seller_stock(uuid,uuid,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
