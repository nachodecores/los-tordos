-- Lee la última modificación real de cada peso usando la auditoría existente.
-- No modifica despachos ni amplía el acceso a perfiles o al historial completo.
begin;
create function public.dispatch_weight_changes(p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.has_access('dispatches.read') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_ids is null or cardinality(p_ids)>500 then raise exception 'Invalid dispatch ids' using errcode='22023'; end if;
 select coalesce(jsonb_agg(to_jsonb(changes)),'[]'::jsonb) into result from (
  select distinct on (e.dispatch_id,field.product)
   e.dispatch_id,field.product,p.name as modified_by,e.occurred_at as modified_at
  from public.dairy_dispatch_events e
  join public.dairy_dispatches d on d.id=e.dispatch_id and d.deleted_at is null
  left join public.staff_profiles p on p.id=e.actor_id
  cross join (values ('provolone'),('parmesan'),('portion')) as field(product)
  where e.dispatch_id=any(p_ids) and e.before_data is not null
   and (e.before_data->>(field.product||'_kg'))::numeric
       is distinct from (e.after_data->>(field.product||'_kg'))::numeric
  order by e.dispatch_id,field.product,e.occurred_at desc,e.id desc
 ) changes;
 return result;
end;
$$;
revoke all on function public.dispatch_weight_changes(uuid[]) from public,anon;
grant execute on function public.dispatch_weight_changes(uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
