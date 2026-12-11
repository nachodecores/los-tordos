import AdminShell from '@/components/admin/AdminShell';
import CommercialDashboard from '@/components/admin/CommercialDashboard';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
export default async function StocksPage(){
 const {profile,supabase}=await requireActor({permission:'dairy_stock.read'});
 return <AdminShell profile={profile}><CommercialDashboard supabase={supabase} view="stocks" canManageStock={hasPermission(profile.roles,'production.manage')}/></AdminShell>;
}
