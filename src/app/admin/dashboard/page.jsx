import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import AdminShell from '@/components/admin/AdminShell';
import CommercialDashboard from '@/components/admin/CommercialDashboard';

export default async function DashboardPage({searchParams}){
 const {profile,supabase}=await requireActor({permission:'production.manage'});
 if(!hasPermission(profile.roles,'dairy_customers.manage'))redirect('/auth/denied');
 return <AdminShell profile={profile}>
  <CommercialDashboard supabase={supabase} params={await searchParams}/>
 </AdminShell>;
}
