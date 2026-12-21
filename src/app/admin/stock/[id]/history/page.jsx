import {notFound} from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import {PageHeading,LoadError} from '@/components/commercial/CommercePage';
import StockHistoryModal from '@/components/stock/StockHistoryModal';
import {requireActor} from '@/lib/auth/access';
import {uuid} from '@/lib/commercial/validation.mjs';

export default async function SellerStockHistoryPage({params}) {
 const {profile,supabase}=await requireActor({permission:'stock.manage'});
 const {id}=await params;
 try{uuid(id,true);}catch{notFound();}
 const {data:seller,error}=await supabase.from('staff_profiles').select('id,name').eq('id',id).maybeSingle();
 if(error)return <LoadError profile={profile} error={error}/>;
 if(!seller)notFound();
 return <AdminShell profile={profile} backHref={`/admin/stock/${id}`}>
  <PageHeading title={`Movimientos de stock · ${seller.name}`}/>
  <StockHistoryModal seller={seller} inline/>
 </AdminShell>;
}
