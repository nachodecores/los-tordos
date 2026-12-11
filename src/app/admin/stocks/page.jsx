import AdminShell from '@/components/admin/AdminShell';
import CommercialDashboard from '@/components/admin/CommercialDashboard';
import {requireActor} from '@/lib/auth/access';
export default async function StocksPage(){
 const {profile,supabase}=await requireActor({permission:'production.manage'});
 return <AdminShell profile={profile}><CommercialDashboard supabase={supabase} view="stocks"/></AdminShell>;
}
