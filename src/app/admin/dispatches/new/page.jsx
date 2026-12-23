import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
export default async function NewDispatchPage(){
 await requireActor({permission:'production.manage'});
 redirect('/admin/dispatches');
}
