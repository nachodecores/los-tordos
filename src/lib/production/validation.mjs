export function productionData(form) {
  const date = String(form.get("elaboration_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.slice(0, 4) === "0000" || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw new Error("Ingresá una fecha válida.");
  const liters = String(form.get("milk_liters") ?? "").trim().replace(",", ".");
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(liters) || Number(liters) <= 0) throw new Error("Ingresá litros mayores a cero, con hasta tres decimales.");
  const counts = {};
  for (const key of ["provolone_count", "parmesan_count"]) {
    const value = String(form.get(key) ?? "").trim();
    if (!/^\d{1,10}$/.test(value) || Number(value) > 2147483647) throw new Error("Ingresá cantidades enteras de hormas, desde cero.");
    counts[key] = Number(value);
  }
  if (!counts.provolone_count && !counts.parmesan_count) throw new Error("Registrá al menos una horma elaborada.");
  const comment=String(form.get('comment')??'').trim();
  if(comment.length>1000)throw new Error('El comentario admite hasta 1000 caracteres.');
  return { elaboration_date: date, milk_liters: liters, ...counts, comment:comment||null };
}
