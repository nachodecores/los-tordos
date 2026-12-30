import '../costs.css';
import AdminShell from '@/components/admin/AdminShell';
import CostReview from '@/components/admin/CostReview';
import {requireActor} from '@/lib/auth/access';
import {incomePeriod,salesMonthLabel} from '@/lib/admin/dashboard.mjs';
import {isSetupError} from '@/lib/commercial/errors.mjs';
export default async function CostsPage({searchParams}){
 const {profile,supabase}=await requireActor({permission:'costs.manage'});
 const comparison=incomePeriod(await searchParams);
 const {data,error}=await supabase.rpc('get_monthly_costs',{p_month:comparison.start});
 const backHref=`/admin/results?${new URLSearchParams({month:comparison.month})}#costos`;
 return <AdminShell profile={profile} indicatorPeriod={comparison} backHref={backHref}>
  <div className="cost-review-heading"><h1>Costos del mes</h1><span>{salesMonthLabel(comparison.month)}</span></div>
  {error?<p role="alert" className="access-error">{isSetupError(error)?'Falta aplicar la migración de Costos en Supabase.':'No pudimos cargar los costos del mes.'}</p>:<CostReview key={comparison.month} initial={data}/>}
 </AdminShell>;
}
