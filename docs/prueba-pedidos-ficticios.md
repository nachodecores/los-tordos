# Muestra manual de clientes y pedidos

Los scripts de `supabase/manual/` son opcionales, no migraciones. Preparados para revision; no ejecutados en Supabase por Codex.

## Preparacion

1. Aplicar antes la migracion `202611190001_order_deliveries.sql`.
2. Desde Usuarios, usar o invitar una cuenta exclusiva de prueba, con rol Reparto y nombre que incluya "prueba". Usar un correo propio al que puedas acceder; completar su ingreso y contrasena. El script no crea cuentas Auth ni cambia permisos.
3. La cuenta puede tener stock previo de otros productos: se conserva sin cambios. No debe tener pedidos previos ajenos a esta muestra. No usar un repartidor operativo.
4. Abrir `supabase/manual/load-demo-orders.sql` y completar `demo_courier_email` con ese correo. Si hay varios administradores activos, completar tambien `demo_admin_email`.
5. Revisar y ejecutar el archivo completo en SQL Editor, sin operar la app simultaneamente.

## Que aparece

- Producto separado `[PRUEBA LT] Producto ficticio`, inactivo para ventas, precio ficticio $10 UYU y peso ficticio 100 g. No modifica el precio ni el stock del provolone real.
- Tres clientes con nombres y domicilios `[PRUEBA LT]`, telefonos sinteticos `+999...` y ubicaciones simuladas en Montevideo. No contactar ni realizar entregas. No valida ni modifica la zona real de cobertura.
- Dos pedidos disponibles de 2 y 1 paquetes, uno reservado de 3 y uno entregado de 2 pendiente de cobro ficticio.
- Una carga inicial ficticia de 12 paquetes y una entrega simulada de 2: saldo fisico 10, comprometido 3, disponible para reservar 7.

Los pedidos llevan origen WhatsApp solamente para respetar el modelo existente: sus identificadores `demo:lt:20261119:*` y eventos explican que son simulaciones, sin mensaje real. No se agrega una operativa manual de pedidos a la aplicacion.

Repetir la carga completa no reinicia los estados ni duplica la muestra. Si aparece una muestra incompleta o una colision de identificadores, aborta en vez de sobrescribir datos.

## Prueba

Entrar como administrador y abrir Pedidos. Ver disponibles, reservados y entregados. Registrar un intento fallido, comprobar que mantiene reserva/stock y luego confirmar una entrega. Revisar el descuento y el historial en Stock. Para probar Reservar para mi, entrar con la cuenta de Reparto de prueba. Administracion puede asignar pedidos a esa cuenta sin otorgarse rol Reparto.

## Retirar la muestra

Revisar y ejecutar completo `supabase/manual/cleanup-demo-orders.sql` sin operar simultaneamente la app. Elimina solo los IDs y el producto reservados para esta muestra, incluyendo los movimientos posteriores generados al probar sus pedidos. Conserva usuarios, invitaciones, auditoria de acceso y registros ajenos. No reinicia la numeracion de pedidos.

Si un cliente/producto de prueba se uso en otro pedido o la muestra perdio sus marcas, la limpieza aborta toda la transaccion. No quitar los prefijos ni mezclar estos clientes/productos con operaciones reales. Retirar la muestra antes de activar automatizaciones de WhatsApp, cobranzas o comisiones: los scripts no incorporan exclusiones para esas integraciones futuras.

La cuenta de prueba se conserva; se puede desactivar desde Usuarios cuando termine la prueba.
