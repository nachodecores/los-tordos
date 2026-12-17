# Base para profesionalizar la aplicación

Revisión del 17/12/2026. Propuesta de referencia; no autoriza por sí sola su implementación.
La aplicación ya se utiliza con operaciones reales de producción y despachos: esa es la prioridad de consolidación.

La arquitectura actual sirve para seguir creciendo. Mantener Next.js y Supabase y consolidar lo existente antes de sumar módulos, sin reescribir la aplicación.

La base cuenta con permisos en servidor y base de datos, operaciones transaccionales, historial de movimientos y controles de modificaciones simultáneas. En la revisión local, las 66 migraciones se aplicaron desde cero y pasaron nueve pruebas de circuitos centrales. Esto verifica el repositorio, no la configuración de producción.

## Recomendaciones priorizadas

1. **Asegurar el circuito elaboración → despacho → stock.** Formalizar cuándo cada operación afecta el saldo y probar correcciones, eliminaciones y entregas parciales. Especialmente la regla actual: descontar un despacho completo únicamente cuando todas sus filas estén entregadas.
2. **Revisar la elaboración automática.** Una elaboración supuesta afecta stock y costos. Resolver feriados, días sin producción y excepciones, para que una omisión de carga no parezca producción real.
3. **Separar resultado mensual y margen comercial.** Restar costos de producción del mes a sus ventas sirve como indicador operativo, pero el parmesano vendido puede haberse elaborado meses antes. Aclarar el alcance del indicador. Rendimientos estimados y tarifas deberían tener fecha de vigencia para evitar alterar meses anteriores al cambiarlos.
4. **Ordenar el código progresivamente.** Los estilos del panel acumulan correcciones superpuestas; panel.css supera los 117 KB al momento de la revisión. Separar estilos y componentes por módulo aprovechando cada intervención. Mantener la lógica de movimientos y permisos concentrada en las operaciones SQL, evitando repetirla en formularios.
5. **Cargar solamente el detalle necesario.** Despachos descarga todas las listas y mantiene tablas ocultas. Cargar primero fechas y totales, y consultar las filas del despacho seleccionado, conservando la interfaz actual.
6. **Preparar un entorno de pruebas separado.** Tener una base de prueba, comprobación automática de migraciones y un procedimiento verificado de respaldo y restauración. La configuración de respaldos remotos no fue verificada desde el repositorio.

## Organización propuesta

Una sola aplicación con módulos claros: Producción; Despachos y clientes mayoristas; Venta particular; Cobranzas y comisiones; Usuarios; Resultados. Resultados consulta los demás módulos, sin modificar sus registros.

En venta particular queda pendiente cerrar el circuito: registrar una compra está separado de marcarla entregada y descontar stock, y el panel sólo muestra las entregadas. Resolverlo antes de habilitar ese circuito para uso real o integrar Mercado Pago.

## Próximo paso recomendado y decisiones pendientes

Auditar y probar producción, despachos y stock como un único circuito, sin cambiar inicialmente la interfaz.

- ¿La elaboración automática queda confirmada directamente o requiere revisión posterior?
- Si se corrige un despacho entregado, ¿el stock se ajusta automáticamente como ahora o requiere confirmación?
- ¿Producción y Logística ya usan sus cuentas habitualmente o la carga está centralizada en el administrador?

La revisión original no modificó código ni la base de producción.
