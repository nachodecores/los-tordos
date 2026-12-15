// Importes exactos: no acumular dinero con coma flotante.
export function pendingSaleTotal(sales) {
 const cents=sales.reduce((sum,sale)=>{
  const value=String(sale.total_amount);
  if(!/^\d+(\.\d{1,2})?$/.test(value))throw new Error('Invalid sale amount');
  const [whole,fraction='']=value.split('.');
  return sum+BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
 },0n);
 return `${cents/100n}.${String(cents%100n).padStart(2,'0')}`;
}

export async function sellerDashboardData(supabase,sellerId) {
 const {data:inventory,error:stockError}=await supabase.rpc('seller_inventory');
 if(stockError)return {error:stockError};
 const sales=[];
 // Paginar también el cálculo para no perder ventas por el límite de la API.
 for(let offset=0;;offset+=500){
  const {data,error}=await supabase.from('seller_sales')
   .select('id,purchase_id,number,customer_name,customer_id,product_name,package_count,total_amount,delivered_at,payment_status,paid_at')
   .eq('seller_id',sellerId).not('delivered_at','is',null)
   .order('id').range(offset,offset+499);
  if(error)return {error};
  sales.push(...data);
  if(data.length<500)break;
 }
 const grouped=new Map();
 for(const sale of sales){
  const key=sale.purchase_id??sale.id;
  // Las ventas históricas sin compra se mantienen independientes.
  if(!key){grouped.set(Symbol(),sale);continue;}
  const previous=grouped.get(key);
  grouped.set(key,previous?{...previous,product_name:`${previous.product_name}, ${sale.product_name}`,package_count:Number(previous.package_count)+Number(sale.package_count),total_amount:pendingSaleTotal([previous,sale]),payment_status:previous.payment_status==='paid'&&sale.payment_status==='paid'?'paid':'pending'}:sale);
 }
 const deliveredSales=[...grouped.values()].sort((a,b)=>(b.delivered_at??'').localeCompare(a.delivered_at??'')||String(b.id??'').localeCompare(String(a.id??'')));
 return {stock:inventory??[],sales:deliveredSales.filter(sale=>sale.payment_status==='pending'),deliveredSales,total:pendingSaleTotal(sales.filter(sale=>sale.payment_status==='pending'))};
}
