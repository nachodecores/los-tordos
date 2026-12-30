import {incomePeriod} from "@/lib/admin/dashboard.mjs";
import {requireActor} from '@/lib/auth/access';

import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import DashboardNavigation from '@/components/admin/DashboardNavigation';
import DashboardSectionCards from '@/components/admin/DashboardSectionCards';
import SellerDashboard from '@/components/commercial/SellerDashboard';
import {sellerDashboardData} from '@/lib/commercial/seller-dashboard.mjs';
import {LoadError} from '@/components/commercial/CommercePage';
import {loadSaleOptions} from '@/lib/commercial/sale-options.mjs';
import {getPanelView} from '@/lib/admin/view-mode';

export default async function DashboardPage({searchParams}){
 const {profile,supabase}=await requireActor();
 const activeView=await getPanelView(profile);
 if(activeView==='reparto'){
  const [data,initialSaleOptions,commissionResult]=await Promise.all([sellerDashboardData(supabase,profile.id),loadSaleOptions(supabase),supabase.rpc('seller_account_summary',{p_seller:profile.id})]);
  if(data.error)return <LoadError profile={profile} error={data.error}/>;
  return <AdminShell profile={profile}><SellerDashboard sellerId={profile.id} commissionStatement={commissionResult.error?null:commissionResult.data} initialSaleOptions={initialSaleOptions.error?null:initialSaleOptions} {...data}/></AdminShell>;
 }
 const params=await searchParams;
 const items=getPanelContent(profile.roles).navigation.filter(item=>item.group!=='retail'&&!['/admin/dashboard','/admin/account','/admin/dispatches','/admin/production','/admin/dairy-customers'].includes(item.href));
 return <AdminShell profile={profile} indicatorPeriod={incomePeriod(params)}>
  <DashboardNavigation roles={profile.roles}/>
  <div className="dashboard-section-shortcuts"><DashboardSectionCards items={items}/></div>
 </AdminShell>;
}
