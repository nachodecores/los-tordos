-- Correccion puntual confirmada por el usuario: un duplicado del 03/11/26 y la elaboracion del 07/11/26.
-- Ejecutar como propietario en SQL Editor. Completar SOLO el correo del administrador que ejecuta esta correccion.
-- No borra fisicamente registros. Conserva auditoria y activa las reversiones de stock existentes.
begin;
do $$
declare
 admin_email text := 'quesosbdce@gmail.com';
 responsible uuid; duplicate_row public.production_batches; retained_row public.production_batches;
 saturday_row public.production_batches; previous public.production_batches; updated public.production_batches;
 target_id uuid; targets uuid[] := array[]::uuid[]; live_duplicates integer; liters numeric;
begin
 select id into responsible from public.staff_profiles where email=lower(trim(admin_email)) and active
  and deleted_at is null and not onboarding_required and roles @> array['admin']::text[];
 if responsible is null then raise exception 'Completar el correo de un administrador habilitado. No se modifico nada.'; end if;
 perform 1 from public.production_batches where id in (
  '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid,
  'ba606cec-cbf8-4597-b028-5431f73c83dc'::uuid) order by id for update;
 if (select count(*) from public.production_batches where id in (
  '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid))<>2 then
  raise exception 'No se encontraron los dos registros originales del 03/11. Revisar antes de continuar.'; end if;
 if exists(select 1 from public.production_batches where id in (
  '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid)
  and (elaboration_date<>date '2026-11-03' or milk_liters<>1000)) then
  raise exception 'Los registros del 03/11 cambiaron. No se modifico nada.'; end if;
 select count(*) into live_duplicates from public.production_batches where id in (
  '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid) and deleted_at is null;
 if live_duplicates=2 then
  select * into duplicate_row from public.production_batches where id in (
   '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid)
   order by created_at desc,id desc limit 1;
  select * into retained_row from public.production_batches where id in (
   '411f59ef-d69f-4437-9c47-518b263166d2'::uuid,'2fad92aa-0e18-456b-af63-c9c4b010ced2'::uuid) and id<>duplicate_row.id;
  if duplicate_row.provolone_count<>retained_row.provolone_count or duplicate_row.parmesan_count<>retained_row.parmesan_count
   or duplicate_row.comment is distinct from retained_row.comment then
   raise exception 'Las dos elaboraciones del 03/11 tienen distintos datos. Revisar cual conservar; no se modifico nada.'; end if;
  targets:=array_append(targets,duplicate_row.id);
 elsif live_duplicates<>1 then raise exception 'No queda una elaboracion vigente del 03/11. Revisar antes de continuar.';
 end if;
 select * into saturday_row from public.production_batches where id='ba606cec-cbf8-4597-b028-5431f73c83dc';
 if saturday_row.id is null or saturday_row.elaboration_date<>date '2026-11-07' or saturday_row.milk_liters<>1000 then
  raise exception 'El registro del 07/11 no coincide con lo confirmado. No se modifico nada.'; end if;
 if saturday_row.deleted_at is null then targets:=array_append(targets,saturday_row.id); end if;
 foreach target_id in array targets loop
  select * into previous from public.production_batches where id=target_id;
  update public.production_batches set deleted_at=now(),deleted_by=responsible,updated_by=responsible,updated_at=now(),version=version+1
   where id=target_id returning * into updated;
  insert into public.production_batch_events(batch_id,actor_id,event_type,before_data,after_data)
   values(target_id,responsible,'deleted',to_jsonb(previous),to_jsonb(updated));
  insert into public.access_audit(actor_id,target_id,action,details)
   values(responsible,target_id,'production.deleted',jsonb_build_object('batch_id',target_id,'version',previous.version,
    'reason','Correccion de noviembre confirmada: duplicado 03/11 y elaboracion inexistente 07/11'));
 end loop;
 select sum(milk_liters) into liters from public.production_batches where deleted_at is null
  and elaboration_date>=date '2026-11-01' and elaboration_date<date '2026-12-01';
 if liters is distinct from 21000::numeric then raise exception 'El total resultante seria % litros, distinto de 21000. Se revierte toda la correccion.',liters; end if;
end;
$$;
commit;
select count(*) as elaboraciones,sum(milk_liters) as litros,sum(milk_liters)*18 as leche_uyu,count(*)*2500 as maestra_uyu
from public.production_batches where deleted_at is null and elaboration_date>=date '2026-11-01' and elaboration_date<date '2026-12-01';
