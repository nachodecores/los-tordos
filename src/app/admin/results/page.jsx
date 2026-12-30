import '../costs.css';
import AdminShell from '@/components/admin/AdminShell';
import CommercialDashboard from '@/components/admin/CommercialDashboard';
import {requireActor} from '@/lib/auth/access';
import {resultsFont} from '@/components/admin/results-fonts';
export default async function ResultsPage({searchParams}){
 const {profile,supabase}=await requireActor({permission:'costs.manage'}),params=await searchParams;
 return <AdminShell profile={profile}><div className={resultsFont.variable}><h1 className="dashboard-detail-title results-title">Resultados</h1><CommercialDashboard supabase={supabase} params={params} view="results"/><aside className="results-yield-note"><h2>Rendimientos de referencia</h2><p>Provo: <strong>10,73 litros/kg</strong> · Parme: <strong>12,02 litros/kg</strong>.</p><p>Estimados al peso de despacho. Se utilizan para repartir el costo real de leche entre los dos quesos; los demás costos se reparten por kg estimado producido.</p></aside></div></AdminShell>;
}
