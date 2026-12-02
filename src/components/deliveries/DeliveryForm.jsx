'use client';
import {useState} from 'react';
import AuthForm from '@/components/auth/AuthForm';
import {operateDelivery} from '@/app/admin/orders/actions';
export default function DeliveryForm({order,manager,canReserve,couriers,requestKey}){
 const available=order.delivery_status==='available';
 const options=[
  available&&canReserve&&['reserve','Reservar para mí'],
  !available&&['deliver','Confirmar entrega'],
  !available&&['fail','Registrar intento fallido'],
  manager&&['reassign',available?'Asignar a repartidor':'Reasignar reserva'],
  manager&&!available&&['release','Liberar reserva'],
 ].filter(Boolean);
 const [operation,setOperation]=useState(options[0]?.[0]||'');
 if(!options.length)return <p className="panel-muted">La reserva requiere una cuenta habilitada para reparto.</p>;
 return <AuthForm action={operateDelivery} submitLabel={options.find(item=>item[0]===operation)?.[1]||'Guardar'}>
  <input type="hidden" name="request_key" value={requestKey}/><input type="hidden" name="order_id" value={order.id}/><input type="hidden" name="version" value={order.version}/>
  <label>Acción<select name="operation" value={operation} onChange={event=>setOperation(event.target.value)}>{options.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
  {operation==='reassign'&&<label>Repartidor<select name="courier_id" required defaultValue=""><option value="">Seleccionar</option>{couriers.filter(item=>item.id!==order.assigned_to).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
  {['fail','release','reassign'].includes(operation)&&<label>Motivo<textarea name="reason" required maxLength={1000} rows={3}/></label>}
  {operation==='deliver'&&<p className="panel-muted">Confirmá únicamente si el cliente recibió el pedido completo. Se descontarán los paquetes del stock de {order.courier_name} y el pago quedará pendiente. Esta versión no envía mensajes de WhatsApp.</p>}
  {operation==='fail'&&<p className="panel-muted">La reserva se conserva. No se descuenta stock ni se reinicia la fecha de reserva.</p>}
  {['reserve','reassign'].includes(operation)&&<p className="panel-muted">Se exige stock suficiente para este pedido y las otras reservas del repartidor.</p>}
 </AuthForm>;
}
