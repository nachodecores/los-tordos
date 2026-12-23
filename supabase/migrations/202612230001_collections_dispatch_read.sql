-- Cobranzas puede consultar despachos, sin modificar filas ni marcar entregas.
begin;
create or replace function private.has_access(permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_profiles p
  where p.id=auth.uid() and p.active and not p.onboarding_required
   and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=p.id)
   and case permission
    when 'dispatches.edit' then p.roles && array['admin','logistica','produccion']::text[]
    when 'dispatches.read' then p.roles && array['admin','logistica','produccion','cobranzas']::text[]
    when 'dispatches.deliver' then p.roles && array['admin','logistica']::text[]
    when 'dispatches.create' then p.roles && array['admin','produccion']::text[]
    when 'dairy_stock.read' then p.roles && array['admin','produccion']::text[]
    when 'production.edit' then p.roles && array['admin','produccion']::text[]
    when 'staff.access' then true
    when 'costs.manage' then p.roles @> array['admin']::text[]
    when 'users.manage' then p.roles @> array['admin']::text[]
    when 'production.manage' then p.roles @> array['admin']::text[]
    when 'dairy_customers.manage' then p.roles @> array['admin']::text[]
    when 'catalog.manage' then p.roles @> array['admin']::text[]
    when 'customers.manage' then p.roles @> array['admin']::text[]
    when 'seller_clients.read' then p.roles && array['admin','reparto','cobranzas']::text[]
    when 'seller_clients.manage' then p.roles && array['admin','reparto']::text[]
    when 'stock.manage' then p.roles @> array['admin']::text[]
    when 'stock.read' then p.roles && array['admin','reparto']::text[]
    when 'collections.manage' then p.roles && array['admin','cobranzas']::text[]
    else false end);
$$;
notify pgrst,'reload schema';
commit;
