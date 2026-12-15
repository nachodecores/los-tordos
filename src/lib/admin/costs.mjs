import {formatDecimal} from '../commercial/format.mjs';
export function normalizedCostAmount(value){
 const raw=String(value??'').trim().replace(',','.');
 if(!/^\d{1,14}(\.\d{1,2})?$/.test(raw))return null;
 const [whole,fraction='']=raw.split('.');
 return `${BigInt(whole)}.${fraction.padEnd(2,'0')}`;
}
export function costBasis(row){
 if(row.key==='other'&&row.automatic_consumption!==undefined)return `Incluye $ ${formatDecimal(row.automatic_consumption,0)} de consumos registrados, más los otros gastos del mes. El importe no puede ser menor al consumo automático.${Number(row.consumption_pending)>0?' Hay consumos con pesos o precios pendientes.':''}`;
 if(row.kind==='purchase')return 'Total de compras del mes. Por defecto es cero; ajustalo si hubo compras.';
 if(row.kind==='monthly')return `Importe mensual sugerido: $ ${formatDecimal(row.suggested_amount,0)}.`;
 const units={milk:'litros',batches:'elaboraciones',dispatches:'fechas de despacho'};
 return `${formatDecimal(row.quantity,row.kind==='milk'?2:0)} ${units[row.kind]} × $ ${formatDecimal(row.rate,0)} = $ ${formatDecimal(row.suggested_amount,0)}.`;
}

// Resta exacta en centesimos. Conserva el signo y no usa coma flotante.
export function costMargin(income,cost){
 if(income===null||income===undefined||cost===null||cost===undefined)return null;
  const normalize=value=>{
  const raw=String(value).trim();if(!/^\d+(\.\d{1,2})?$/.test(raw))return null;
  const [whole,fraction='']=raw.split('.');return `${BigInt(whole)}.${fraction.padEnd(2,'0')}`;
 };
 const a=normalize(income),b=normalize(cost);
 if(a===null||b===null)return null;
 const cents=value=>{const [whole,fraction]=value.split('.');return BigInt(whole)*100n+BigInt(fraction);};
 const difference=cents(a)-cents(b),absolute=difference<0n?-difference:difference;
 return `${difference<0n?'-':''}${absolute/100n}.${String(absolute%100n).padStart(2,'0')}`;
}
export function costSlices(rows){
 const cents=value=>{const [whole,fraction='']=String(value).split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));};
 const known=rows.filter(row=>row.amount!==null&&cents(row.amount)>0n).map(row=>({...row,cents:cents(row.amount)}))
  .sort((a,b)=>a.cents===b.cents?a.key.localeCompare(b.key):a.cents>b.cents?-1:1);
 const total=known.reduce((sum,row)=>sum+row.cents,0n);
 return known.map(row=>({id:row.key,name:row.label,amount:row.amount,fraction:Number(row.cents)/Number(total)}));
}
export function groupedCostRows(rows){
 const groups={assistant:['labor','Mano de obra'],cheesemaker:['labor','Mano de obra'],electricity:['energy','Energía'],gas:['energy','Energía'],supplies:['supplies_group','Insumos varios'],packaging:['supplies_group','Insumos varios'],maintenance:['maintenance_other','Mantenimiento y otros gastos'],other:['maintenance_other','Mantenimiento y otros gastos']};
 const result=new Map();
 for(const row of rows){
  const [key,label]=groups[row.key]??[row.key,row.label];
  if(!result.has(key))result.set(key,{key,label,cents:0n,known:false,items:[]});
  const group=result.get(key);
  group.items.push({key:row.key,label:row.label,amount:row.amount});
  if(row.amount!==null){const [whole,fraction='']=String(row.amount).split('.');group.cents+=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));group.known=true;}
 }
 return [...result.values()].map(({key,label,cents,known,items})=>({key,label,items,amount:known?`${cents/100n}.${String(cents%100n).padStart(2,'0')}`:null}));
}
