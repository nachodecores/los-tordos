import { formatDate, formatDateOnly } from "@/lib/commercial/format.mjs";
import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { requireActor } from "@/lib/auth/access";
import { uuid } from "@/lib/commercial/validation.mjs";
import ProductionForm from "@/components/production/ProductionForm";
import { PageHeading, LoadError } from "@/components/commercial/CommercePage";

export default async function ProductionDetailPage({ params }) {
  const { profile, supabase } = await requireActor({ permission: "production.manage" });
  const { id } = await params;
  try { uuid(id, true); } catch { notFound(); }
  const { data: batch, error } = await supabase.from("production_batches").select("*").eq("id", id).maybeSingle();
  if (error) return <LoadError profile={profile} error={error} />;
  if (!batch) notFound();
  const { data: events, error: historyError } = await supabase.from("production_batch_events").select("id,event_type,occurred_at,before_data,after_data,staff_profiles(name)").eq("batch_id", id).order("id", { ascending: false });
  if (historyError) return <LoadError profile={profile} error={historyError} />;
  return <AdminShell profile={profile}><PageHeading eyebrow="Producción" title="Editar elaboración" />
    {batch.deleted_at ? <p>Este registro fue eliminado. Se conserva su historial.</p> : <section className="commerce-form-card"><ProductionForm key={batch.version} batch={batch} /></section>}
    <section><h2>Historial de cambios</h2>{events.map(event => <details key={event.id}><summary>{event.event_type === "created" ? "Registro" : "Corrección"} · {formatDate(event.occurred_at)} · {event.staff_profiles?.name ?? "Administrador"}</summary>
      {[["Antes", event.before_data], ["Después", event.after_data]].filter(([, value]) => value).map(([label, value]) => <p key={label}>{label}: {formatDateOnly(value.elaboration_date)} · {value.milk_liters} litros · {value.provolone_count} hormas Provo · {value.parmesan_count} hormas Parme.</p>)}
    </details>)}</section>
  </AdminShell>;
}
