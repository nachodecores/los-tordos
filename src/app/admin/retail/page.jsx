import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
export default async function RetailPage(){
 await requireActor();
 redirect('/admin/dashboard');
}
