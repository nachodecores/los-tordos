# Pedidos, reservas y entregas

## Entrega implementada

Lista `/admin/orders` y detalle por pedido. Sin carga manual ni borradores. Los pedidos reales entraran cuando se conecte WhatsApp; no se insertan pedidos ficticios en Supabase.

- Administracion ve todos los pedidos confirmados y puede asignar, liberar o reasignar con motivo. Tambien puede registrar entrega o intento fallido del responsable asignado.
- Reparto ve disponibles y propios, reserva para si mismo y registra entregas o intentos fallidos propios. El telefono del cliente se muestra despues de reservar; precios y totales quedan limitados a administracion.
- Cobranzas conserva sus permisos anteriores; este modulo no incorpora pantallas ni confirmacion de pagos.
- Las reservas requieren stock fisico suficiente descontando otras reservas. Reservar no descuenta el stock fisico.
- Entregar descuenta paquetes, registra movimientos vinculados al pedido y cambia pago a pendiente dentro de la misma transaccion. Claves de operacion, versiones y unicidad impiden doble descuento al reintentar.
- Intento fallido exige motivo y conserva responsable, reserva, fecha y stock comprometido.
- Una correccion manual no puede bajar el saldo por debajo de las reservas comprometidas.
- Liberaciones y reasignaciones quedan en el historial. Se conserva la primera fecha de reserva; no se reinicia silenciosamente el reloj. Los eventos guardan cada intervencion. Falta aprobar el criterio definitivo de alertas antes de implementarlas.

Las operaciones bloquean el pedido y las cuentas de stock correspondientes. Las reservas usan los mismos bloqueos de cuenta que entradas/correcciones. Las tablas de pedidos siguen sin escritura directa para usuarios autenticados: se accede mediante RPC con autorizacion en base y servidor.

## Activacion manual

1. Haber aplicado las migraciones anteriores hasta `202611130008_simplify_roles.sql`.
2. Ejecutar una sola vez `supabase/migrations/202611190001_order_deliveries.sql` completo en SQL Editor. Preparado localmente; Codex no lo ejecuta remotamente.
3. Recargar la app. Administracion y Reparto tendran Pedidos en el menu. La lista puede estar vacia hasta integrar WhatsApp.
4. No crear pedidos ficticios ni volver a habilitar la RPC de borradores en la base real.

La migracion agrega campos a eventos y movimientos, amplia el tipo de movimiento de stock y crea funciones y una proteccion del saldo comprometido. No elimina tablas, pedidos, movimientos ni usuarios. No modifica migraciones aplicadas.

## Limites de esta etapa

No integra WhatsApp, envios, comisiones, conciliacion, cobros, cancelaciones, alertas ni mapa de pedidos. Al entregar, el pendiente de cobro se representa en el pedido existente. No se registra un pago ni se envia un mensaje. El circuito comercial completo aun requiere las integraciones y decisiones pendientes.

Pruebas automaticas en PostgreSQL aislado con datos ficticios: stock comprometido, operaciones repetidas, versiones antiguas, reserva unica, entrega, intento fallido, liberacion, reasignacion, privacidad y permisos. La comprobacion concurrente con conexiones independientes y el recorrido autenticado en Supabase real quedan para validacion posterior; las pruebas en memoria no sustituyen esas verificaciones.
