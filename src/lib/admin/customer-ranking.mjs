function exact(value,places){const [whole,fraction='']=value.split('.');return BigInt(whole)*10n**BigInt(places)+BigInt(fraction.padEnd(places,'0'));}
export function roundedSalesTotals(totals){
 function round(value,places,multiple){
  if(value===null)return null;
  const quantum=BigInt(multiple)*10n**BigInt(places);
  return String((exact(value,places)+quantum/2n)/quantum*BigInt(multiple));
 }
 return {kg:round(totals.kg,3,50),amount:round(totals.amount,2,1000)};
}
export function customerTotals(rows){
 function sum(key,places){
  const known=rows.filter(row=>row[key]!==null);
  if(rows.length&&!known.length)return null;
  const factor=10n**BigInt(places),value=known.reduce((total,row)=>total+exact(row[key],places),0n);
  return `${value/factor}.${String(value%factor).padStart(places,'0')}`;
 }
 return {kg:sum('kg',3),amount:sum('amount',2),pendingWeights:rows.some(row=>row.pending_weights!=='0'),pendingValues:rows.some(row=>row.pending_values!=='0')};
}
export function customerShares(rows){
 const total=rows.reduce((sum,row)=>sum+(row.amount===null?0n:exact(row.amount,2)),0n);
 return new Map(rows.map(row=>{
  if(total===0n||row.amount===null)return [row.customer_id,null];
  const share=(exact(row.amount,2)*10000n+total/2n)/total;
  return [row.customer_id,`${share/100n},${String(share%100n).padStart(2,'0')} %`];
 }));
}
export function rankCustomers(rows,by='kg'){
 const key=by==='amount'?'amount':'kg',places=key==='amount'?2:3;
 return [...rows].sort((a,b)=>{
  if(a[key]===null&&b[key]!==null)return 1;
  if(b[key]===null&&a[key]!==null)return -1;
  if(a[key]!==null&&b[key]!==null){const first=exact(a[key],places),second=exact(b[key],places);if(first!==second)return first>second?-1:1;}
  return a.name.localeCompare(b.name,'es')||a.customer_id.localeCompare(b.customer_id);
 });
}
