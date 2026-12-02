import {uuid,positiveInteger,text} from '../commercial/validation.mjs';
export function deliveryData(form){
 const action=String(form.get('operation')||'');
 if(!['reserve','deliver','fail','release','reassign'].includes(action))throw new Error('Elegí una operación válida.');
 return {
  p_key:uuid(form.get('request_key'),true),p_id:uuid(form.get('order_id'),true),p_version:positiveInteger(form.get('version'),true),p_action:action,
  p_courier_id:action==='reassign'?uuid(form.get('courier_id'),true):null,
  p_reason:text(form.get('reason'),'el motivo',1000,['fail','release','reassign'].includes(action)),
 };
}
export const deliveryLabels={available:'Disponible',reserved:'Reservado',out_for_delivery:'Reservado',failed:'Reservado',delivered:'Entregado'};
export const eventLabels={'delivery.reserve':'Pedido reservado','delivery.reassign':'Reserva reasignada','delivery.release':'Reserva liberada','delivery.fail':'Intento de entrega fallido','delivery.deliver':'Pedido entregado'};
