export function customerOrderState(balance){
 if(!balance)return {key:'unknown',label:'No disponible',canOrder:false};
 if(Number(balance.pending_delivery_count)>0)return {key:'ordered',label:'Pedido',canOrder:false};
 if(Number(balance.pending_count)>0)return {key:'delivered',label:'Entregado',canOrder:false};
 return {key:'settled',label:'Al día',canOrder:true};
}
