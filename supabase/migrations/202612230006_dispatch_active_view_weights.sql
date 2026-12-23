-- La marca de peso usa la vista activa al editar, no todos los roles de la cuenta.
begin;
alter table public.dairy_dispatch_events add column actor_view text check(actor_view in ('admin','logistica','produccion'));
create or replace function private.capture_dispatch_actor_roles() returns trigger
language plpgsql security definer set search_path='' as $$
declare selected text:=nullif(current_setting('app.dispatch_actor_view',true),'');
begin
 select roles into new.actor_roles from public.staff_profiles where id=new.actor_id;
 if selected is not null then
  if new.actor_id is distinct from auth.uid() or not (selected=any(coalesce(new.actor_roles,'{}'::text[]))) then raise exception 'Invalid actor view' using errcode='42501'; end if;
  new.actor_view:=selected;
 else
  new.actor_view:=case when new.actor_roles @> array['admin']::text[] then 'admin'
   when new.actor_roles @> array['logistica']::text[] then 'logistica'
   when new.actor_roles @> array['produccion']::text[] then 'produccion' else null end;
 end if;
 return new;
end;
$$;
create function public.save_dairy_dispatch_in_view(p_id uuid,p_version integer,p_key uuid,p_data jsonb,p_delivered boolean,p_view text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid; previous_view text:=current_setting('app.dispatch_actor_view',true);
begin
 if not private.has_access('dispatches.edit') or p_view is null or p_view not in ('admin','logistica','produccion')
 or not exists(select 1 from public.staff_profiles where id=auth.uid() and p_view=any(roles)) then raise exception 'Forbidden' using errcode='42501'; end if;
 perform set_config('app.dispatch_actor_view',p_view,true);
 result:=public.save_dairy_dispatch_with_delivery(p_id,p_version,p_key,p_data,p_delivered);
 perform set_config('app.dispatch_actor_view',coalesce(previous_view,''),true);
 return result;
end;
$$;
revoke all on function public.save_dairy_dispatch_in_view(uuid,integer,uuid,jsonb,boolean,text) from public,anon;
grant execute on function public.save_dairy_dispatch_in_view(uuid,integer,uuid,jsonb,boolean,text) to authenticated;
create or replace function public.dispatch_weight_changes(p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('dispatches.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_ids is null or cardinality(p_ids)>500 then raise exception 'Invalid dispatch ids' using errcode='22023'; end if;
 with latest as (
  select distinct on(e.dispatch_id,field.product) e.dispatch_id,field.product,p.name as modified_by,e.occurred_at as modified_at,
   case when e.actor_view is not null then e.actor_view='logistica'
   -- En antecedentes ambiguos de cuentas admin no se presume una edicion desde Logistica.
   else coalesce(e.actor_roles,p.roles,'{}'::text[]) @> array['logistica']::text[]
    and not(coalesce(e.actor_roles,p.roles,'{}'::text[]) @> array['admin']::text[]) end as logistics
  from public.dairy_dispatch_events e
  join public.dairy_dispatches d on d.id=e.dispatch_id and d.deleted_at is null
  left join public.staff_profiles p on p.id=e.actor_id
  cross join(values('provolone'),('parmesan'),('portion')) as field(product)
  where e.dispatch_id=any(p_ids) and e.before_data is not null
   and (e.before_data->>(field.product||'_kg'))::numeric is distinct from (e.after_data->>(field.product||'_kg'))::numeric
  order by e.dispatch_id,field.product,e.occurred_at desc,e.id desc
 )
 select coalesce(jsonb_agg(jsonb_build_object('dispatch_id',dispatch_id,'product',product,'modified_by',modified_by,'modified_at',modified_at)),'[]'::jsonb)
 into result from latest where logistics;
 return result;
end;
$$;
notify pgrst,'reload schema';
commit;
