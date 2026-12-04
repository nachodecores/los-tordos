-- Cuenta corriente de hormas. No establece un saldo inicial ni altera registros anteriores.
begin;

create table public.dairy_stock_opening (
 singleton boolean primary key default true check(singleton),
 count_date date not null,
 provolone_count integer not null check(provolone_count>=0),
 parmesan_count integer not null check(parmesan_count>=0),
 request_key uuid not null unique,
 created_by uuid not null references public.staff_profiles(id) on delete restrict,
 created_at timestamptz not null default now()
);
create table public.dairy_stock_movements (
 id bigint generated always as identity primary key,
 effective_date date not null,
 source_type text not null check(source_type in ('production','dispatch','manual')),
 source_id uuid not null,
 source_version integer not null,
 leg text not null check(leg in ('entry','reversal')),
 provolone_delta bigint not null,
 parmesan_delta bigint not null,
 reason text not null check(length(trim(reason)) between 1 and 500),
 actor_id uuid references public.staff_profiles(id) on delete restrict,
 request_key uuid unique,
 created_at timestamptz not null default now(),
 unique(source_type,source_id,source_version,leg),
 check(provolone_delta<>0 or parmesan_delta<>0)
);
create index dairy_stock_movements_date_idx on public.dairy_stock_movements(effective_date);
-- La clasificacion se refiere a la ocurrencia del movimiento, nunca a su fecha de carga.
create table public.dairy_stock_cutoff_decisions (
 source_type text not null check(source_type in ('production','dispatch')),
 source_id uuid not null,
 after_count boolean not null,
 version integer not null default 1,
 updated_by uuid not null references public.staff_profiles(id) on delete restrict,
 updated_at timestamptz not null default now(),
 primary key(source_type,source_id)
);
alter table public.dairy_stock_opening enable row level security;
alter table public.dairy_stock_movements enable row level security;
alter table public.dairy_stock_cutoff_decisions enable row level security;
revoke all on public.dairy_stock_opening,public.dairy_stock_movements,public.dairy_stock_cutoff_decisions from public,anon,authenticated;
-- Lectura y escritura solamente por RPC; no hay acceso minorista ni escrituras directas.

create function private.track_dairy_stock() returns trigger
language plpgsql security definer set search_path='' as $$
declare origin text; old_date date; new_date date; direction integer;
begin
 perform pg_advisory_xact_lock(74673041);
 origin:=case when tg_table_name='production_batches' then 'production' else 'dispatch' end;
 direction:=case when origin='production' then 1 else -1 end;
 new_date:=case when origin='production' then (to_jsonb(new)->>'elaboration_date')::date else (to_jsonb(new)->>'dispatch_date')::date end;
 if tg_op='UPDATE' then
  old_date:=case when origin='production' then (to_jsonb(old)->>'elaboration_date')::date else (to_jsonb(old)->>'dispatch_date')::date end;
  if old_date=new_date and old.provolone_count=new.provolone_count and old.parmesan_count=new.parmesan_count
     and (old.deleted_at is null)=(new.deleted_at is null) then return new; end if;
  if old.deleted_at is null and (old.provolone_count>0 or old.parmesan_count>0) then
   insert into public.dairy_stock_movements(effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_id)
   values(old_date,origin,new.id,new.version,'reversal',-direction*old.provolone_count::bigint,-direction*old.parmesan_count::bigint,'Reversión por corrección o eliminación',auth.uid());
  end if;
 end if;
 if new.deleted_at is null and (new.provolone_count>0 or new.parmesan_count>0) then
  insert into public.dairy_stock_movements(effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_id)
  values(new_date,origin,new.id,new.version,'entry',direction*new.provolone_count::bigint,direction*new.parmesan_count::bigint,
   case when origin='production' then 'Elaboración' else 'Despacho' end,new.updated_by);
 end if;
 return new;
end;
$$;
revoke all on function private.track_dairy_stock() from public,anon,authenticated;
create trigger production_stock_ledger after insert or update on public.production_batches for each row execute function private.track_dairy_stock();
create trigger dispatch_stock_ledger after insert or update on public.dairy_dispatches for each row execute function private.track_dairy_stock();

-- Antecedentes para poder elegir luego el corte. No suman un saldo sin un conteo inicial.
insert into public.dairy_stock_movements(effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_id)
 select elaboration_date,'production',id,version,'entry',provolone_count,parmesan_count,'Elaboración',updated_by
 from public.production_batches where deleted_at is null and (provolone_count>0 or parmesan_count>0);
insert into public.dairy_stock_movements(effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_id)
 select dispatch_date,'dispatch',id,version,'entry',-provolone_count::bigint,-parmesan_count::bigint,'Despacho',updated_by
 from public.dairy_dispatches where deleted_at is null and (provolone_count>0 or parmesan_count>0);

create function public.initialize_dairy_stock(p_date date,p_provolone integer,p_parmesan integer,p_key uuid) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_stock_opening;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(74673041);
 if p_date is null or p_date>(now() at time zone 'America/Montevideo')::date or p_key is null
  or p_provolone is null or p_parmesan is null or p_provolone<0 or p_parmesan<0 then
  raise exception 'Invalid opening count' using errcode='22023'; end if;
 select * into previous from public.dairy_stock_opening;
 if found then
  if previous.request_key=p_key and previous.count_date=p_date and previous.provolone_count=p_provolone and previous.parmesan_count=p_parmesan then return; end if;
  raise exception 'Opening count already registered' using errcode='23505';
 end if;
 insert into public.dairy_stock_opening(count_date,provolone_count,parmesan_count,request_key,created_by)
 values(p_date,p_provolone,p_parmesan,p_key,auth.uid());
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_stock.initialized',jsonb_build_object('date',p_date,'provolone',p_provolone,'parmesan',p_parmesan));
end;
$$;

create function public.add_dairy_stock_adjustment(p_date date,p_provolone integer,p_parmesan integer,p_reason text,p_key uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare opening public.dairy_stock_opening; previous public.dairy_stock_movements; result bigint;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(74673041);
 select * into opening from public.dairy_stock_opening;
 if not found then raise exception 'Opening count required' using errcode='22023'; end if;
 if p_date is null or p_date<opening.count_date or p_date>(now() at time zone 'America/Montevideo')::date
  or p_provolone is null or p_parmesan is null or (p_provolone=0 and p_parmesan=0)
  or p_reason is null or length(trim(p_reason)) not between 3 and 500 or p_key is null then
  raise exception 'Invalid stock adjustment' using errcode='22023'; end if;
 select * into previous from public.dairy_stock_movements where request_key=p_key;
 if found then
  if previous.effective_date=p_date and previous.provolone_delta=p_provolone and previous.parmesan_delta=p_parmesan
   and previous.reason=trim(p_reason) and previous.actor_id=auth.uid() then return previous.id; end if;
  raise exception 'Request key already used' using errcode='22023';
 end if;
 insert into public.dairy_stock_movements(effective_date,source_type,source_id,source_version,leg,provolone_delta,parmesan_delta,reason,actor_id,request_key)
 values(p_date,'manual',p_key,1,'entry',p_provolone,p_parmesan,trim(p_reason),auth.uid(),p_key) returning id into result;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dairy_stock.adjusted',jsonb_build_object('movement_id',result,'provolone',p_provolone,'parmesan',p_parmesan,'reason',trim(p_reason)));
 return result;
end;
$$;

create function public.classify_dairy_stock_cutoff(p_source text,p_id uuid,p_after boolean,p_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare opening_date date; previous public.dairy_stock_cutoff_decisions;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(74673041);
 select count_date into opening_date from public.dairy_stock_opening;
 if opening_date is null or p_source is null or p_source not in ('production','dispatch') or p_id is null or p_after is null
  or not exists(select 1 from public.dairy_stock_movements where source_type=p_source and source_id=p_id and effective_date=opening_date) then
  raise exception 'Invalid cutoff movement' using errcode='22023'; end if;
 select * into previous from public.dairy_stock_cutoff_decisions where source_type=p_source and source_id=p_id;
 if coalesce(previous.version,0) is distinct from p_version then raise exception 'Record changed' using errcode='40001'; end if;
 insert into public.dairy_stock_cutoff_decisions(source_type,source_id,after_count,updated_by)
 values(p_source,p_id,p_after,auth.uid()) on conflict(source_type,source_id) do update
 set after_count=excluded.after_count,updated_by=auth.uid(),updated_at=now(),version=public.dairy_stock_cutoff_decisions.version+1;
 insert into public.access_audit(actor_id,target_id,action,details) values(auth.uid(),p_id,'dairy_stock.cutoff_classified',jsonb_build_object('source',p_source,'previous',previous.after_count,'after_count',p_after));
end;
$$;

create function public.get_dairy_stock(p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare opening public.dairy_stock_opening; result jsonb; today date:=(now() at time zone 'America/Montevideo')::date;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select * into opening from public.dairy_stock_opening;
 with relevant as (
  select m.*,d.after_count,case
   when opening.count_date is null then 'uninitialized'
   when m.effective_date>today then 'future'
   when m.effective_date<opening.count_date then 'before'
   when m.effective_date>opening.count_date or m.source_type='manual' or d.after_count then 'included'
   when d.after_count=false then 'before' else 'pending' end as inclusion,
   p.name as actor_name,
   case when m.source_type='dispatch' then coalesce(s.customer_name,case s.destination when 'portioning' then 'Fraccionamiento' when 'consumption' then 'Consumo' when 'melting' then 'Fundición' else s.destination end) end as destination
  from public.dairy_stock_movements m
  left join public.dairy_stock_cutoff_decisions d on d.source_type=m.source_type and d.source_id=m.source_id
  left join public.staff_profiles p on p.id=m.actor_id
  left join public.dairy_dispatches s on m.source_type='dispatch' and s.id=m.source_id
 ), totals as (
  select coalesce(sum(provolone_delta) filter(where inclusion='included'),0) as provo,
   coalesce(sum(parmesan_delta) filter(where inclusion='included'),0) as parme from relevant
 ), cutoff as (
  select m.source_type,m.source_id,max(m.id) as last_id,sum(m.provolone_delta)::text as provolone_delta,sum(m.parmesan_delta)::text as parmesan_delta,
   d.after_count,coalesce(d.version,0) as version,max(m.destination) as destination
  from relevant m left join public.dairy_stock_cutoff_decisions d on d.source_type=m.source_type and d.source_id=m.source_id
  where m.effective_date=opening.count_date and m.source_type<>'manual'
  group by m.source_type,m.source_id,d.after_count,d.version
  having sum(m.provolone_delta)<>0 or sum(m.parmesan_delta)<>0
 ), page as (
  select id::text,effective_date,source_type,source_id,source_version,leg,provolone_delta::text,parmesan_delta::text,reason,actor_name,destination,inclusion,created_at
  from relevant where opening.count_date is not null and effective_date>=opening.count_date and (p_before is null or id<p_before)
  order by id desc limit 50
 )
 select jsonb_build_object('opening',case when opening.count_date is null then null else jsonb_build_object('date',opening.count_date,'provolone',opening.provolone_count,'parmesan',opening.parmesan_count) end,
  'provolone',case when opening.count_date is null then null else (opening.provolone_count+t.provo)::text end,
  'parmesan',case when opening.count_date is null then null else (opening.parmesan_count+t.parme)::text end,
  'pending_count',(select count(*) from cutoff where after_count is null),
  'cutoff',coalesce((select jsonb_agg(to_jsonb(c) order by last_id desc) from cutoff c),'[]'::jsonb),
  'movements',coalesce((select jsonb_agg(to_jsonb(p) order by p.id::bigint desc) from page p),'[]'::jsonb)
 ) into result from totals t;
 return result;
end;
$$;

revoke all on function public.initialize_dairy_stock(date,integer,integer,uuid),public.add_dairy_stock_adjustment(date,integer,integer,text,uuid),public.classify_dairy_stock_cutoff(text,uuid,boolean,integer),public.get_dairy_stock(bigint) from public,anon;
grant execute on function public.initialize_dairy_stock(date,integer,integer,uuid),public.add_dairy_stock_adjustment(date,integer,integer,text,uuid),public.classify_dairy_stock_cutoff(text,uuid,boolean,integer),public.get_dairy_stock(bigint) to authenticated;
notify pgrst,'reload schema';
commit;
