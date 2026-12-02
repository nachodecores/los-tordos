"use server";
import { revalidatePath } from 'next/cache';
import { requireActor } from '@/lib/auth/access';
import { uuid,positiveInteger } from '@/lib/commercial/validation.mjs';
import { portioningData } from '@/lib/production/portioning-validation.mjs';
import { saveError } from '@/lib/commercial/errors.mjs';
import {PORTIONING_ENABLED} from '@/lib/production/features.mjs';

export async function savePortioningRow(form){
 if(!PORTIONING_ENABLED)return {error:'Esta sección está en suspenso.'};
 const {supabase}=await requireActor({permission:'production.manage'});let args;
 try{args={p_id:uuid(form.get('id')),p_version:positiveInteger(form.get('version')),p_key:uuid(form.get('request_key'),true),p_data:portioningData(form)};}
 catch(error){return {error:error.message};}
 const {data:id,error}=await supabase.rpc('save_portioning_batch',args);
 if(error)return {error:saveError(error),reloadRequired:!error.code};
 const {data:record,error:readError}=await supabase.from('portioning_batches').select('*').eq('id',id).single();
 if(readError)return {error:'Se guardó el fraccionamiento, pero no pudimos actualizar la fila. Recargá antes de continuar.',reloadRequired:true};
 revalidatePath('/admin/portioning');return {record};
}
export async function deletePortioningRow(id,version){
 if(!PORTIONING_ENABLED)return {error:'Esta sección está en suspenso.'};
 const {supabase}=await requireActor({permission:'production.manage'});let args;
 try{args={p_id:uuid(id,true),p_version:positiveInteger(version,true)};}catch(error){return {error:error.message};}
 const {error}=await supabase.rpc('delete_portioning_batch',args);
 if(error)return {error:saveError(error)};
 revalidatePath('/admin/portioning');return {success:true};
}
