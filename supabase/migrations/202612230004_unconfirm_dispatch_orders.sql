-- Desconfirmar devuelve el pedido a preparacion y conserva el historial anterior.
begin;
alter table private.dispatch_order_preparations drop constraint dispatch_order_preparations_dispatch_date_customer_id_key;
create function public.unconfirm_dispatch_order(p_id uuid,p_version integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.dairy_dispatches; day date; preparation_id uuid; quantities jsonb;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 select dispatch_date into day from public.dairy_dispatches where id=p_id;
 if not found then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||day::text,0));
 select * into previous from public.dairy_dispatches where id=p_id for update;
 if previous.deleted_at is not null then raise exception 'Dispatch not found' using errcode='P0002'; end if;
 if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 if previous.delivered or previous.collected then raise exception 'Delivered or collected order' using errcode='23514'; end if;
 if exists(select 1 from private.dispatch_order_lists where dispatch_date=day and deleted_at is not null) then raise exception 'List deleted' using errcode='22023'; end if;
 insert into private.dispatch_order_lists(dispatch_date,created_by) values(day,auth.uid()) on conflict do nothing;
 quantities:=jsonb_build_object('provolone_count',previous.provolone_count,'provolone_kg',previous.provolone_kg,
 'parmesan_count',previous.parmesan_count,'parmesan_kg',previous.parmesan_kg,'portion_count',previous.portion_count,'portion_kg',previous.portion_kg);
 perform public.delete_dairy_dispatch_row(p_id,p_version);
 insert into private.dispatch_order_preparations(dispatch_date,customer_id,customer_name,destination,data,updated_by)
 values(day,previous.customer_id,coalesce(previous.customer_name,case previous.destination when 'consumption' then 'Consumo' when 'portioning' then 'Fraccionamiento' when 'melting' then 'Fundición' else 'Descarte' end),previous.destination,quantities,auth.uid()) returning id into preparation_id;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dispatch.order_unconfirmed',jsonb_build_object('dispatch_id',p_id,'preparation_id',preparation_id,'date',day));
 return preparation_id;
end;
$$;
revoke all on function public.unconfirm_dispatch_order(uuid,integer) from public,anon;
grant execute on function public.unconfirm_dispatch_order(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
