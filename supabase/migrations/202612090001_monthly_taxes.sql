-- Impuestos mensuales: sugerencia editable de $30.000, sin validar automaticamente.
begin;
insert into public.cost_concepts(key,label,kind,sort_order)
 values('taxes','Impuestos','monthly',14)
 on conflict(key) do nothing;
insert into public.cost_rates(concept_key,effective_month,amount)
 values('taxes','0001-01-01',30000)
 on conflict(concept_key,effective_month) do nothing;
notify pgrst,'reload schema';
commit;
