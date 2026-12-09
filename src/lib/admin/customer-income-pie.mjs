import {rankCustomers,customerTotals} from './customer-ranking.mjs';
const cents=value=>{const [whole,fraction='']=value.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));};
const decimal=value=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;
export function customerIncomeSlices(rows){
 const ranked=rankCustomers(rows,'amount').filter(row=>row.amount!==null&&cents(row.amount)>0n);
 const groups=ranked.slice(0,4).map(row=>({id:row.customer_id,name:row.name,value:cents(row.amount),rows:[row]}));
 const remaining=ranked.slice(4),other=remaining.reduce((sum,row)=>sum+cents(row.amount),0n);
 if(other>0n)groups.push({id:'other-customers',name:'Otros',value:other,rows:remaining});
 const total=groups.reduce((sum,row)=>sum+row.value,0n);
 return groups.map(row=>{const percent=(row.value*10000n+total/2n)/total,weights=customerTotals(row.rows);return {id:row.id,name:row.name,customers:row.rows,amount:decimal(row.value),kg:weights.kg,pendingWeights:weights.pendingWeights,fraction:Number(row.value)/Number(total),percent:`${percent/100n},${String(percent%100n).padStart(2,'0')} %`};});
}