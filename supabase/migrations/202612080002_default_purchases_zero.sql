-- Compras sin movimientos: sugerir cero. No pisa importes cargados ni validaciones manuales.
begin;
insert into public.cost_rates(concept_key,effective_month,amount)
 values('purchases','0001-01-01',0)
 on conflict(concept_key,effective_month) do nothing;
notify pgrst,'reload schema';
commit;
