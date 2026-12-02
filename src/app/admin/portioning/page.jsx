import AdminShell from '@/components/admin/AdminShell';
import { requireActor } from '@/lib/auth/access';
import { listingParams } from '@/lib/commercial/search.mjs';
import { PageHeading,LoadError } from '@/components/commercial/CommercePage';
import { Pagination } from '@/components/commercial/ListingControls';
import PortioningTable from '@/components/production/PortioningTable';
import {notFound} from 'next/navigation';
import {PORTIONING_ENABLED} from '@/lib/production/features.mjs';

export default async function PortioningPage({searchParams}){
 if(!PORTIONING_ENABLED)notFound();
 const {profile,supabase}=await requireActor({permission:'production.manage'});
 const {page,from,to}=listingParams(await searchParams);
 const {data,error,count}=await supabase.from('portioning_batches').select('*',{count:'exact'}).is('deleted_at',null).order('portioning_date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(from,to);
 if(error)return <LoadError profile={profile} error={error}/>;
 return <AdminShell profile={profile}>
  <PageHeading eyebrow="Producción" title="Fraccionamiento" description="Hormas utilizadas y paquetes obtenidos en la quesería."/>
  <p className="panel-muted">Por ahora, estos registros no modifican los stocks.</p>
  <PortioningTable key={page} batches={data}/>
  <Pagination base="/admin/portioning" page={page} count={count} q=""/>
 </AdminShell>;
}
