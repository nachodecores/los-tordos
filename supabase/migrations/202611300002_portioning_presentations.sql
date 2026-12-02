-- Desglosa lo obtenido en fetas/pedazo sin asignar presentaciones a registros anteriores.
-- No mueve stock ni modifica el catalogo.
begin;
alter table public.portioning_batches add column outputs jsonb;
alter table public.portioning_batches add constraint portioning_outputs_array
 check(outputs is null or (jsonb_typeof(outputs)='array' and jsonb_array_length(outputs) between 1 and 2));

create or replace function public.save_portioning_batch(p_id uuid,p_version integer,p_key uuid,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.portioning_batches; result public.portioning_batches; batch_date date;
 line jsonb; product public.commercial_products; normalized jsonb:='[]'::jsonb;
 seen text[]:='{}'; product_ids uuid[]:='{}'; total_count bigint:=0; total_kg numeric:=0;
 qty integer; kg numeric; presentation text; product_id uuid;
begin
 if not private.has_access('production.manage') then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
  or p_data - array['portioning_date','cheese_type','whole_count','input_kg','outputs']::text[] <> '{}'::jsonb
  or coalesce(p_data->>'portioning_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  or coalesce(p_data->>'cheese_type','') not in ('provolone','parmesan')
  or coalesce(p_data->>'whole_count','') !~ '^[0-9]{1,10}$'
  or coalesce(p_data->>'input_kg','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$'
  or jsonb_typeof(p_data->'outputs') is distinct from 'array' then
  raise exception 'Invalid portioning fields' using errcode='22023';
 end if;
 if jsonb_array_length(p_data->'outputs') not between 1 and 2 then raise exception 'Outputs required' using errcode='22023'; end if;
 begin batch_date:=(p_data->>'portioning_date')::date;
 exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid date' using errcode='22023'; end;
 -- Altas repetidas devuelven el registro vigente sin duplicar ni reconstruir sus resultados.
 if p_id is null then
  if p_key is null then raise exception 'Request key required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('portioning:'||p_key::text,0));
  select * into previous from public.portioning_batches where request_key=p_key;
  if found then
   if previous.created_by<>auth.uid() or previous.request_data is distinct from p_data or previous.deleted_at is not null then
    raise exception 'Request key already used' using errcode='22023';
   end if;
   return previous.id;
  end if;
 else
  select * into previous from public.portioning_batches where id=p_id and deleted_at is null for update;
  if not found then raise exception 'Portioning not found' using errcode='P0002'; end if;
  if p_version is distinct from previous.version then raise exception 'Record changed' using errcode='40001'; end if;
 end if;
 for line in select value from jsonb_array_elements(p_data->'outputs') loop
  if jsonb_typeof(line) is distinct from 'object'
   or line - array['presentation','product_id','package_count','output_kg']::text[] <> '{}'::jsonb
   or coalesce(line->>'presentation','') not in ('fetas','pedazo')
   or coalesce(line->>'product_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
   or coalesce(line->>'package_count','') !~ '^[0-9]{1,10}$'
   or coalesce(line->>'output_kg','') !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$' then
   raise exception 'Invalid output' using errcode='22023';
  end if;
  presentation:=line->>'presentation'; product_id:=(line->>'product_id')::uuid;
  qty:=(line->>'package_count')::integer; kg:=(line->>'output_kg')::numeric;
  if presentation=any(seen) or product_id=any(product_ids) or qty<=0 or kg<=0 then
   raise exception 'Invalid output quantities or duplicate presentation/product' using errcode='22023';
  end if;
  select * into product from public.commercial_products where id=product_id for share;
  if not found then raise exception 'Product not found' using errcode='23503'; end if;
  -- Conserva el nombre acordado en la ficha historica si el producto no cambio.
  normalized:=normalized||jsonb_build_array(jsonb_build_object('presentation',presentation,'product_id',product.id,
   'product_name',coalesce((select v->>'product_name' from jsonb_array_elements(previous.outputs) v
    where v->>'presentation'=presentation and v->>'product_id'=product.id::text),product.name),
   'package_count',qty,'output_kg',kg));
  seen:=array_append(seen,presentation);product_ids:=array_append(product_ids,product_id);
  total_count:=total_count+qty; total_kg:=total_kg+kg;
 end loop;
 if p_id is null then
  insert into public.portioning_batches(request_key,request_data,portioning_date,cheese_type,whole_count,input_kg,package_count,output_kg,outputs,created_by,updated_by)
   values(p_key,p_data,batch_date,p_data->>'cheese_type',(p_data->>'whole_count')::integer,(p_data->>'input_kg')::numeric,
    total_count,total_kg,normalized,auth.uid(),auth.uid()) returning * into result;
 else
  update public.portioning_batches set portioning_date=batch_date,cheese_type=p_data->>'cheese_type',
   whole_count=(p_data->>'whole_count')::integer,input_kg=(p_data->>'input_kg')::numeric,
   package_count=total_count,output_kg=total_kg,outputs=normalized,
   updated_by=auth.uid(),updated_at=now(),version=version+1 where id=p_id returning * into result;
 end if;
 insert into public.portioning_batch_events(batch_id,actor_id,event_type,before_data,after_data)
  values(result.id,auth.uid(),case when p_id is null then 'created' else 'updated' end,
   case when p_id is null then null else to_jsonb(previous) end,to_jsonb(result));
 return result.id;
end;
$$;
revoke all on function public.save_portioning_batch(uuid,integer,uuid,jsonb) from public,anon;
grant execute on function public.save_portioning_batch(uuid,integer,uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
