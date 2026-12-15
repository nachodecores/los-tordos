"use server";
import {revalidatePath} from 'next/cache';
import {requireActor} from '@/lib/auth/access';
import {isSetupError} from '@/lib/commercial/errors.mjs';
export async function saveMonthlyCost(input){
 const {supabase}=await requireActor({permission:'costs.manage'});
 if(!input||typeof input.month!=='string'||!/^\d{4}-\d{2}-01$/.test(input.month)||typeof input.key!=='string'
  ||!Number.isInteger(input.version)||input.version<0||typeof input.fingerprint!=='string'
  ||typeof input.override!=='boolean'||typeof input.validate!=='boolean'
  ||(input.override&&(typeof input.amount!=='string'||!/^\d{1,14}(\.\d{1,2})?$/.test(input.amount))))return {error:'Revisá el importe ingresado.'};
 const {data,error}=await supabase.rpc('save_monthly_cost',{
  p_month:input.month,p_key:input.key,p_version:input.version,p_fingerprint:input.fingerprint,
  p_override:input.override,p_amount:input.override?input.amount:null,p_validate:input.validate,
 });
 if(error)return {error:error.code==='22023'&&error.message?.includes('Cost below automatic consumption')?'El total de Otros gastos no puede ser menor al importe automático de los consumos registrados.':
  error.code==='40001'?'El costo o sus datos de origen cambiaron. Cerrá el formulario y recargá la página antes de guardar.':
  error.code==='42501'?'Tu cuenta no tiene permiso para administrar costos.':
  isSetupError(error)?'Falta aplicar la migración de Costos.':
  ['22023','22003'].includes(error.code)?'Ingresá un importe válido, mayor o igual a cero.':'No pudimos guardar el costo. Recargá y comprobá su estado antes de intentar nuevamente.'};
 revalidatePath('/admin/dashboard');
 revalidatePath('/admin/results');
 revalidatePath('/admin/costs');
 return {data};
}
