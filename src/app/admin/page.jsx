import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import {getPanelContent} from '@/lib/admin/panel.mjs';
import AdminShell from '@/components/admin/AdminShell';
import SectionCards from '@/components/admin/SectionCards';

export default async function AdminPage({searchParams}){
 const {profile}=await requireActor();
 const params=await searchParams;
 // Conserva enlaces anteriores a meses del panel comercial.
 if(hasPermission(profile.roles,'production.manage')&&hasPermission(profile.roles,'dairy_customers.manage')){
  const month=params?.month??params?.income_month??params?.ranking_month;
  if(typeof month==='string'&&/^\d{4}-\d{2}$/.test(month))redirect(`/admin/dashboard?${new URLSearchParams({month})}`);
 }
 const items=getPanelContent(profile.roles).navigation.filter(item=>!['/admin','/admin/account'].includes(item.href));
 return <AdminShell profile={profile}>
  <div className="panel-page-heading"><h1>Inicio</h1></div>
  <SectionCards items={items}/>
 </AdminShell>;
}
