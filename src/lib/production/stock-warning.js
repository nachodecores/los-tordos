import 'server-only';

// El guardado de elaboraciones/despachos también funciona antes de aplicar la migración de stock.
export async function dairyStockWarning(supabase){
 let result;
 try{result=await supabase.rpc('get_dairy_stock_snapshot',{p_before:null,p_history:false});}catch{return 'El registro se guardó. No pudimos verificar el saldo; actualizá Stock quesería.';}
 const {data,error}=result;
 if(error)return ['PGRST202','42P01'].includes(error.code)?null:'El registro se guardó. No pudimos verificar el saldo; actualizá Stock quesería.';
 if(!data?.opening)return null;
 const warnings=[];
 if(BigInt(data.provolone)<0n||BigInt(data.parmesan)<0n)warnings.push('El stock de quesería quedó negativo. Revisá entradas pendientes o registrá un ajuste.');
 if(data.pending_count>0)warnings.push('Hay movimientos del día del conteo pendientes de indicar antes o después en Stock quesería. El saldo es provisional.');
 return warnings.join(' ')||null;
}
