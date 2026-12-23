-- Permite reutilizar la fecha de una lista eliminada sin perder sus antecedentes.
begin;
create or replace function public.create_dispatch_order_list(p_date date) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_date is null then raise exception 'Date required' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('dispatch-date:'||p_date::text,0));
 if exists(select 1 from private.dispatch_order_lists where dispatch_date=p_date and deleted_at is null)
 or exists(select 1 from public.dairy_dispatches where dispatch_date=p_date and deleted_at is null) then
  raise exception 'Date already exists' using errcode='23505';
 end if;
 -- Cierra las preparaciones anteriores: la lista nueva comienza en blanco.
 update private.dispatch_order_preparations set declined_at=now(),version=version+1,updated_by=auth.uid(),updated_at=now()
 where dispatch_date=p_date and dispatch_id is null and declined_at is null;
 insert into private.dispatch_order_lists(dispatch_date,created_by) values(p_date,auth.uid())
 on conflict(dispatch_date) do update set deleted_at=null;
 insert into private.dispatch_order_preparations(dispatch_date,customer_id,customer_name,updated_by)
 select p_date,id,name,auth.uid() from public.dairy_customers;
 insert into public.access_audit(actor_id,action,details) values(auth.uid(),'dispatch.list_created',jsonb_build_object('date',p_date));
end;
$$;
notify pgrst,'reload schema';
commit;
