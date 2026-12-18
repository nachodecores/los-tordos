"use server";
import {requireActor} from '@/lib/auth/access';
import {uuid} from '@/lib/commercial/validation.mjs';
import {loadDairyStockData} from '@/lib/production/stock-data.mjs';

function failure(error){
 if(['42P01','PGRST202'].includes(error?.code))return 'Falta habilitar Stock quesería en la base de datos.';
 if(error?.code==='40001')return 'El registro cambió. Actualizá la pantalla antes de volver a guardar.';
 if(error?.code==='23505')return 'El conteo inicial ya fue registrado. Actualizá la pantalla.';
 if(error?.code==='42501')return 'Tu cuenta no tiene permiso para gestionar este stock.';
 if(['22023','22003','22P02','23514'].includes(error?.code))return 'Revisá fecha, cantidades y motivo. El movimiento no puede ser anterior al conteo inicial ni futuro.';
 return 'No pudimos confirmar el resultado. Actualizá la pantalla antes de volver a intentarlo.';
}
function count(value){
 const raw=String(value??'').trim();
 if(!/^\d{1,10}$/.test(raw)||Number(raw)>2147483647)throw new Error('Ingresá cantidades enteras desde cero.');
 return Number(raw);
}
function date(value){
 const raw=String(value??'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)||raw.startsWith('0000')||!Number.isFinite(Date.parse(raw))||new Date(raw).toISOString().slice(0,10)!==raw)throw new Error('Ingresá una fecha válida.');
 return raw;
}
export async function loadDairyStock(before=null,includeHistory=true){
 const {supabase}=await requireActor({permission:'dairy_stock.read'});
 if(before!==null&&!/^[1-9]\d{0,18}$/.test(String(before)))return {error:'No pudimos identificar la página de movimientos.'};
 if(typeof includeHistory!=='boolean')return {error:'Consulta de stock no válida.'};
 const {data,error}=await loadDairyStockData(supabase,before,includeHistory);
 return error?{error:failure(error)}:{data};
}
export async function saveDairyStock(mode,form){
 const {supabase}=await requireActor({permission:'production.manage'});
 let args,operation;
 try{
  const p_key=uuid(form.get('request_key'),true),p_date=date(form.get('date'));
  if(mode==='verification'){
   operation='verify_dairy_stock';args={p_key,p_provolone:count(form.get('provolone')),p_parmesan:count(form.get('parmesan'))};
  }else if(mode==='opening'){
   operation='initialize_dairy_stock';args={p_date,p_key,p_provolone:count(form.get('provolone')),p_parmesan:count(form.get('parmesan'))};
  }else if(mode==='adjustment'){
   const direction=form.get('direction'),provolone=count(form.get('provolone')||'0'),parmesan=count(form.get('parmesan')||'0'),p_reason=String(form.get('reason')??'').trim();
   if(!['in','out'].includes(direction)||(!provolone&&!parmesan)||p_reason.length<3||p_reason.length>500)throw new Error('Ingresá al menos una cantidad mayor que cero y un motivo.');
   const sign=direction==='out'?-1:1;
   operation='add_dairy_stock_adjustment';args={p_date,p_key,p_reason,p_provolone:provolone*sign,p_parmesan:parmesan*sign};
  }else throw new Error('Operación no válida.');
 }catch(error){return {error:error.message};}
 const {error}=await supabase.rpc(operation,args);
 if(error)return {error:mode==='verification'&&error.code==='40001'?'El conteo no coincide con el stock actual. Revisá las cantidades y recargá la pantalla si hubo movimientos.':failure(error),reloadRequired:!error.code};
 const result=await loadDairyStock();
 return result.error?{error:'Se guardó el movimiento, pero no pudimos actualizar el saldo. Recargá la pantalla.',reloadRequired:true}:result;
}
export async function classifyDairyStock(source,id,after,version){
 const {supabase}=await requireActor({permission:'production.manage'});
 try{uuid(id,true);if(!['production','dispatch'].includes(source)||typeof after!=='boolean'||!Number.isInteger(version)||version<0)throw new Error();}
 catch{return {error:'No pudimos identificar el movimiento.'};}
 const {error}=await supabase.rpc('classify_dairy_stock_cutoff',{p_source:source,p_id:id,p_after:after,p_version:version});
 if(error)return {error:failure(error)};
 return loadDairyStock();
}
