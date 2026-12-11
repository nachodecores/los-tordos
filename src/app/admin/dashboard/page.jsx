import {incomePeriod} from "@/lib/admin/dashboard.mjs";
import {requireActor} from '@/lib/auth/access';

import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import DashboardNavigation from '@/components/admin/DashboardNavigation';
import DashboardSectionCards from '@/components/admin/DashboardSectionCards';

export default async function DashboardPage({searchParams}){
 const {profile}=await requireActor();
 const params=await searchParams;
 const items=getPanelContent(profile.roles).navigation.filter(item=>item.group!=='retail'&&!['/admin/dashboard','/admin/account','/admin/dispatches','/admin/production','/admin/dairy-customers'].includes(item.href));
 return <AdminShell profile={profile} indicatorPeriod={incomePeriod(params)}>
  <DashboardNavigation roles={profile.roles}/>
  <div className="dashboard-section-shortcuts"><DashboardSectionCards items={items}/></div>
 </AdminShell>;
}