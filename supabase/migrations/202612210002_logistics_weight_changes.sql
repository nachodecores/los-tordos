-- Sólo subraya el peso si su última modificación real fue de Logística.
begin;
alter table public.dairy_dispatch_events add column actor_roles text[];
create function private.capture_dispatch_actor_roles() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 select roles into new.actor_roles from public.staff_profiles where id=new.actor_id;
 return new;
end;
$$;
revoke all on function private.capture_dispatch_actor_roles() from public,anon,authenticated;
create trigger capture_dispatch_actor_roles before insert on public.dairy_dispatch_events
 for each row execute function private.capture_dispatch_actor_roles();

create or replace function public.dispatch_weight_changes(p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('dispatches.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_ids is null or cardinality(p_ids)>500 then raise exception 'Invalid dispatch ids' using errcode='22023'; end if;
 with latest as (
  select distinct on (e.dispatch_id,field.product)
   e.dispatch_id,field.product,p.name as modified_by,e.occurred_at as modified_at,
   -- Los eventos anteriores no guardaban roles: se consulta el perfil actual.
   coalesce(e.actor_roles,p.roles,'{}'::text[]) @> array['logistica']::text[] as logistics
  from public.dairy_dispatch_events e
  join public.dairy_dispatches d on d.id=e.dispatch_id and d.deleted_at is null
  left join public.staff_profiles p on p.id=e.actor_id
  cross join (values ('provolone'),('parmesan'),('portion')) as field(product)
  where e.dispatch_id=any(p_ids) and e.before_data is not null
   and (e.before_data->>(field.product||'_kg'))::numeric
       is distinct from (e.after_data->>(field.product||'_kg'))::numeric
  order by e.dispatch_id,field.product,e.occurred_at desc,e.id desc
 )
 select coalesce(jsonb_agg(jsonb_build_object('dispatch_id',dispatch_id,'product',product,
  'modified_by',modified_by,'modified_at',modified_at)),'[]'::jsonb)
 into result from latest where logistics;
 return result;
end;
$$;
revoke all on function public.dispatch_weight_changes(uuid[]) from public,anon;
grant execute on function public.dispatch_weight_changes(uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
