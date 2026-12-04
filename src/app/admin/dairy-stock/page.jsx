import AdminShell from '@/components/admin/AdminShell';
import {requireActor} from '@/lib/auth/access';
import {LoadError} from '@/components/commercial/CommercePage';
import DairyStock from '@/components/production/DairyStock';
import {nextProductionDate} from '@/lib/production/defaults.mjs';

export default async function DairyStockPage(){
 const {profile,supabase}=await requireActor({permission:'production.manage'});
 const {data,error}=await supabase.rpc('get_dairy_stock');
 if(error)return <LoadError profile={profile} error={error}/>;
 return <AdminShell profile={profile}><DairyStock initial={data} today={nextProductionDate(null)}/></AdminShell>;
}
