import Link from "next/link";
import { requireActor } from "@/lib/auth/access";
import AdminShell from "@/components/admin/AdminShell";
import CommercialDashboard from "@/components/admin/CommercialDashboard";
import {hasPermission} from "@/lib/auth/permissions.mjs";

export default async function AdminPage({searchParams}) {
  const { profile,supabase } = await requireActor();
  if(hasPermission(profile.roles,'production.manage')&&hasPermission(profile.roles,'dairy_customers.manage'))return <AdminShell profile={profile}>
    <div className="panel-page-heading"><p className="panel-eyebrow">Inicio</p><h1>Panel comercial</h1><p>Ventas de hormas de la quesería.</p></div>
    <CommercialDashboard supabase={supabase} params={await searchParams}/>
  </AdminShell>;
  return <AdminShell profile={profile}><div className="panel-page-heading"><p className="panel-eyebrow">Inicio</p><h1>Mi panel</h1><p>Tu espacio de trabajo en Los Tordos.</p></div>{hasPermission(profile.roles,'seller_clients.manage')&&<section className="commerce-section"><h2>Clientes</h2><p>Registrá nombre, teléfono y dirección de entrega de los clientes.</p><Link href="/admin/customers" className="panel-primary-link">Ver clientes</Link></section>}</AdminShell>;
}
