const statuses=new Set(['available','reserved','out_for_delivery','failed']);
export function orderMarkers(orders){
 const groups=new Map(),pending=[];let count=0;
 for(const order of orders){
  if(!statuses.has(order.delivery_status))continue;
  const lat=Number(order.latitude),lon=Number(order.longitude);
  if(order.latitude==null||order.longitude==null||!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -85||lat > 85||lon < -180||lon > 180){pending.push({id:order.id,number:order.number});continue;}
  const available=order.delivery_status==='available';
  const entry={name:'#'+order.number+' · '+order.recipient_name+' · '+(available?'Disponible':'Reservado'+(order.courier_name?' · '+order.courier_name:'')),address:order.delivery_address_text,href:'/admin/orders/'+order.id};
  const key=lon+':'+lat;
  if(!groups.has(key))groups.set(key,{point:[lon,lat],entries:[],available:0,reserved:0});
  const group=groups.get(key);group.entries.push(entry);group[available?'available':'reserved']++;count++;
 }
 const markers=Array.from(groups.values()).map(group=>({...group,name:group.entries.length===1?group.entries[0].name:group.entries.length+' pedidos en este domicilio',color:group.available&&group.reserved?'#6c1e73':group.available?'#287746':'#b46512'}));
 return {markers,pending,count};
}

export async function loadOrderMap(supabase){
 async function bucket(filter){
  const orders=[];let total=0;
  // Hasta 500 por estado, sin ignorar silenciosamente el limite.
  for(let page=1;page<=20;page++){
   const result=await supabase.rpc('commercial_delivery_orders',{p_filter:filter,p_page:page});
   if(result.error)return {error:result.error,orders:[],total:0};
   const rows=result.data||[];
   if(page===1)total=Number(rows[0]?.total_count||0);
   orders.push(...rows);
   if(rows.length<25||orders.length>=total)break;
  }
  return {orders,total};
 }
 const results=await Promise.all([bucket('available'),bucket('reserved')]);
 const error=results.find(result=>result.error)?.error;
 if(error)return {error,orders:[],truncated:false};
 const orders=Array.from(new Map(results.flatMap(result=>result.orders).map(order=>[order.id,order])).values());
 return {orders,truncated:results.some(result=>result.total>result.orders.length)};
}
