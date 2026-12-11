import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import DashboardSectionCards from '@/components/admin/DashboardSectionCards';
export default async function RetailPage(){
 const {profile}=await requireActor();
 const items=getPanelContent(profile.roles).navigation.filter(item=>item.group==='retail'&&item.href!=='/admin/products');
 if(!items.length)redirect('/auth/denied');
 return <AdminShell profile={profile}><div className="retail-detail-page"><DashboardSectionCards items={items}/></div></AdminShell>;
}
