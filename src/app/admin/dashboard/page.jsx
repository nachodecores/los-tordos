import {incomePeriod} from "@/lib/admin/dashboard.mjs";
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import CommercialDashboard from '@/components/admin/CommercialDashboard';
import DashboardSectionCards from '@/components/admin/DashboardSectionCards';

export default async function DashboardPage({searchParams}){
 const {profile,supabase}=await requireActor();
 const params=await searchParams;
 const commercial=hasPermission(profile.roles,'production.manage')&&hasPermission(profile.roles,'dairy_customers.manage');
 const items=getPanelContent(profile.roles).navigation.filter(item=>!['/admin/dashboard','/admin/account',...(commercial?['/admin/dispatches','/admin/production','/admin/dairy-customers']:[])].includes(item.href));
 return <AdminShell profile={profile} indicatorPeriod={incomePeriod(params)}>
  {commercial&&<CommercialDashboard supabase={supabase} params={params}/>}
  <div className="dashboard-section-shortcuts"><DashboardSectionCards items={items}/></div>
 </AdminShell>;
}