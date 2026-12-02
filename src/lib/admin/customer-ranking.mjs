function exact(value,places){const [whole,fraction='']=value.split('.');return BigInt(whole)*10n**BigInt(places)+BigInt(fraction.padEnd(places,'0'));}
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
