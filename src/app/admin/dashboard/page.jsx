import {incomePeriod} from "@/lib/admin/dashboard.mjs";
import {requireActor} from '@/lib/auth/access';

import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import DashboardNavigation from '@/components/admin/DashboardNavigation';
import DashboardSectionCards from '@/components/admin/DashboardSectionCards';
import SellerDashboard from '@/components/commercial/SellerDashboard';
import {sellerDashboardData} from '@/lib/commercial/seller-dashboard.mjs';
import {LoadError} from '@/components/commercial/CommercePage';

export default async function DashboardPage({searchParams}){
 const {profile,supabase}=await requireActor();
 if(profile.roles.includes('reparto')&&!profile.roles.includes('admin')){
  const data=await sellerDashboardData(supabase,profile.id);
  if(data.error)return <LoadError profile={profile} error={data.error}/>;
  const otherRoles=profile.roles.filter(role=>role!=='reparto');
  return <AdminShell profile={profile}><SellerDashboard profile={{id:profile.id,name:profile.name}} {...data}/>{otherRoles.length>0&&<DashboardNavigation roles={otherRoles}/>}</AdminShell>;
 }
 const params=await searchParams;
 const items=getPanelContent(profile.roles).navigation.filter(item=>item.group!=='retail'&&!['/admin/dashboard','/admin/account','/admin/dispatches','/admin/production','/admin/dairy-customers'].includes(item.href));
 return <AdminShell profile={profile} indicatorPeriod={incomePeriod(params)}>
  <DashboardNavigation roles={profile.roles}/>
  <div className="dashboard-section-shortcuts"><DashboardSectionCards items={items}/></div>
 </AdminShell>;
}
