# Diagnóstico de rendimiento — 30/12/2026

## Alcance y límites

Revisión del código actual de la app interna, consultas Supabase, SQL versionado, navegación, modales, estilos y recursos. Se consultaron las guías de la versión instalada de Next.js sobre fetching y prefetching.

El diagnóstico inicial fue de sólo lectura. La implementación autorizada se detalla al final. No se midieron tiempos del despliegue, planes de ejecución de la base real, tráfico efectivo del teléfono, región del servidor o región de Supabase. Los tamaños citados son archivos fuente sin compresión, no bytes descargados por un navegador. El build local existente es anterior a cambios recientes, por lo que no se usa como medición del bundle actual.

El principal candidato a explicar las esperas es la cantidad de consultas y las dependencias entre ellas. Esto se observa en el código; su peso relativo frente al SQL, la red y el navegador necesita medición.

## Hallazgos priorizados

### 1. Guardar solicita el historial de stock aunque sólo necesita un aviso — prioridad alta

`src/lib/production/stock-warning.js` llama `get_dairy_stock()` para decidir si hay saldo negativo o movimientos pendientes del corte. La RPC devuelve también la página de movimientos y sus correcciones. `src/app/admin/dispatches/actions.js` espera ese resultado después de guardar y volver a leer la fila y sus modificaciones de peso. Las acciones de producción también usan este helper.

Propuesta mínima: utilizar la variante existente `get_dairy_stock_snapshot` con `p_history:false`. Conservar el aviso y la validación en servidor. Después evaluar que la propia RPC de escritura devuelva fila actualizada y aviso, para evitar otras consultas posteriores. No anunciar éxito antes de confirmar la escritura.

### 2. Consultas independientes se ejecutan en serie — prioridad alta

- `src/app/admin/dispatches/page.jsx`: primero completa toda la carga del despacho, después consulta clientes, después precios de Admin.
- `src/lib/production/dispatch-page.mjs`: tras conocer la fecha, espera fechas vecinas antes de traer las filas; estas consultas pueden arrancar juntas. La anotación de pesos sí depende de conocer los IDs.
- `src/app/admin/production/page.jsx`: espera la página de elaboraciones antes de solicitar los valores por defecto.
- `src/app/admin/customers/page.jsx`: espera clientes, después autores y después saldos. Los autores no dependen de la página; los saldos sí dependen de sus IDs.

Ejemplo de recorrido normal en Despachos de Admin: el código programa una llamada de autenticación en proxy, tres en `requireActor` y siete lecturas/RPC de datos para una fecha con menos de 500 filas. Son llamadas programadas, no una medición de solicitudes efectivas: la deduplicación de GET, el refresco de tokens y las cachés pueden alterar el tráfico real.

Primer paso: paralelizar sólo lo independiente. Paso posterior: una RPC de lectura que devuelva la fecha, vecinas, filas, preparaciones y cambios de peso correspondientes, respetando los permisos del rol. No cargar el histórico completo.

### 3. Controles de acceso repetidos en algunas cargas — prioridad alta

`src/proxy.js` valida el usuario. `src/lib/auth/access.js` vuelve a consultar el usuario, valida la sesión y lee el perfil, en serie. La página Vendedor llama además a `saleOptions(true)`, que vuelve a ejecutar `requireActor` desde una página ya autenticada. Algunas acciones de stock llaman otra acción que vuelve a autenticar.

Propuesta: separar helpers internos que reciben el cliente Supabase ya autenticado de las acciones públicas que siempre autorizan. Memoizar dentro de una misma petición cuando corresponda, sin compartir sesiones entre peticiones. Revisar en una segunda etapa si sesión válida y perfil pueden recuperarse juntos.

No quitar la comprobación de sesión, desactivación, onboarding, rol activo ni RLS. Proxy y render tienen contextos diferentes: no asumir que una caché de React elimina trabajo entre ambos.

### 4. Resultados carga y renderiza contenido cerrado — prioridad alta

`src/components/admin/CommercialDashboard.jsx` solicita seis RPC al entrar, incluidos históricos semanal y mensual completos. `CustomerRanking`, `CostsPanel` y `DispatchHistoryChart` mantienen gráficas montadas dentro de contenedores colapsados: ocultarlas con CSS no evita consultar, serializar ni hidratar esos datos.

Además, `commercial_dashboard_unit_costs` llama a su función base, que ya calcula costos y pesos históricos, y luego vuelve a pedir costos y pesos para el desglose (`202612110005_cheese_unit_costs.sql` y `202612170001_unit_cost_breakdown.sql`). La página solicita por separado `get_monthly_costs`.

Propuesta: cargar inicialmente totales necesarios para Ventas, Costos y Margen; pedir y montar gráficos al desplegarlos. Guardar el resultado por mes dentro de la vista, invalidando al cambiar datos. Reutilizar una sola base de cálculos dentro de una RPC mensual. No truncar el histórico que el usuario pidió conservar: consultarlo al abrir.

### 5. Vendedor carga clientes e historial de comisiones anticipadamente — prioridad alta para esa vista

`src/app/admin/dashboard/page.jsx` llama `saleOptions(true)` al entrar. Esa función pagina todos los clientes y los envía al navegador; el modal filtra localmente los primeros 20 resultados. Esto evita la espera al abrir el formulario con pocos clientes, pero encarece entrar y cada `router.refresh` conforme crezca la lista.

`sellerDashboardData` consulta inventario y después pedidos pendientes, aunque ambos son independientes. El panel obtiene `seller_commission_statement`, que construye movimientos y saldos acumulados, aunque inicialmente sólo muestra el saldo.

Propuesta: mantener productos listos; búsqueda de clientes por texto desde servidor, limitada y con debounce. Consultar inventario y pedidos en paralelo. Separar saldo resumido de historial, cargando este último al abrirlo. Mantener las comprobaciones actuales de pedido abierto e idempotencia.

### 6. Detalle de un vendedor recupera datos de otros vendedores — prioridad media

`src/app/admin/stock/[id]/page.jsx` llama `commercial_stock_balances` sin filtro y luego filtra en JavaScript. Además, `seller_account_detail` recupera ventas del mes y pagos históricos aunque esa interfaz ya fue simplificada para mostrar Saldo y acceso al historial.

Propuesta: lectura de cuentas filtrada por vendedor y RPC de saldo resumido. Conservar los historiales bajo demanda. Revisar el `prefetch={true}` de cada detalle en `StockBalancesTable`: medir cuántas precargas completas dispara en producción; preferir precarga por intención si se están descargando todos los vendedores. No deshabilitar toda precarga por defecto.

### 7. Stock: buena base de carga diferida, pero hay trabajo SQL potencialmente creciente — prioridad media

El modal ya conserva el último resultado mientras actualiza, y la primera apertura pasa `includeHistory:false`. Eso mejora la reapertura pero no elimina el costo de la consulta inicial. Cada apertura vuelve a comprobar permisos y recuperar saldo/salmuera.

`get_dairy_stock_snapshot` contiene sumas, agrupaciones y lectura del libro de movimientos. `loadDairyStockData` añade consultas de elaboraciones y, con historial, comentarios. El planner puede evitar parte de los CTE de historial cuando `p_history=false`; no se afirma que siempre los ejecute.

Medir con `EXPLAIN (ANALYZE, BUFFERS)` usando datos representativos. Si el libro crece y resulta costoso, optimizar primero la consulta; considerar saldo resumido transaccional sólo si los números justifican esa complejidad. El libro auditado sigue siendo la fuente verificable.

### 8. Recursos, fuentes y efectos visuales — prioridad secundaria hasta medir

- CSS común de Admin: `panel.css` 151.196 bytes; `sales-editorial.css` 27.137; `costs.css` 14.608. Total 192.941 bytes fuente, antes de minificación/compresión. Todos se importan en el layout de Admin, incluso costos en páginas operativas.
- El layout carga Roboto Flex, Archivo Black y Orbitron para todas las páginas internas; Inter y Knockout están en el layout raíz. Evaluar qué fuentes se necesitan por ruta, sin alterar la identidad visual.
- `tachofoto.png`: 2.240.672 bytes fuente. Las ilustraciones PNG de queso rondan 1,25 y 1,71 MB. Se usan con `next/image`, por lo que no equivale a descargar necesariamente el original. Verificar formatos y tamaños efectivamente servidos antes de reemplazarlas.
- `sinfingris.png`: 59.731 bytes; no parece la primera prioridad por peso.
- Hay desenfoques amplios (`backdrop-filter`), máscaras y transiciones de alto. Pueden afectar teléfonos modestos; medir composición y repintado antes de cambiar el diseño.

Separar CSS por módulos y cargar formularios/gráficas pesados bajo demanda. No atribuir lentitud de la app interna a fotografías de la web pública que no se descargan en esa ruta. No eliminar archivos del repositorio como supuesto arreglo del tráfico.

### 9. Índices y búsquedas: candidatos sujetos a planes reales

Ya hay índices por fecha de despachos/elaboraciones, cliente y vendedor de ventas y un índice parcial de pedidos abiertos por cliente. No corresponde agregar índices indiscriminadamente.

Candidatos para revisar: entregados sin cobrar por fecha en `dairy_dispatches`; pendientes por vendedor en `seller_sales`; nombre/teléfono con búsquedas `ilike '%texto%'`; consultas y ordenación de la auditoría de pesos. Un índice de texto convencional no resuelve automáticamente búsquedas con comodín inicial.

No se verificaron los índices instalados en producción ni el volumen real. El repositorio sólo permite revisar lo que declaran las migraciones.

## Lo que ya está bien encaminado

- Elaboraciones pagina 10 registros; Despachos trae una fecha en lugar de todas las tablas.
- Stock e historiales tienen carga diferida y límites de página.
- Varias páginas usan `Promise.all` y los guardados devuelven filas para actualizar la UI sin recargarla completa.
- Las imágenes principales usan `next/image`; la navegación usa `Link`.
- Ya hay un `loading.jsx` general y avisos de carga.

Mantener estas decisiones. Un spinner o el dato anterior pueden mejorar la percepción, pero no sustituyen reducir consultas y datos.

## Orden de trabajo recomendado

1. Medir una línea base en producción o en un build actual de producción: abrir Despachos, cambiar fecha, guardar un peso, guardar elaboración, abrir/reabrir Stock, entrar a Vendedor, buscar cliente y cambiar mes en Resultados. Comparar primera carga y repetición. Registrar tiempos de servidor, RPC y navegador; no guardar datos personales ni tokens en logs.
2. Primera tanda acotada: consultas independientes en paralelo, helper de autenticación reutilizado dentro de la petición y aviso de stock sin historial. Medir otra vez y ejecutar pruebas de permisos, stock, concurrencia e idempotencia.
3. Segunda tanda: lecturas/escrituras RPC con respuestas completas y resumen de saldo, gráficos/historiales bajo demanda y búsqueda de clientes limitada.
4. Sólo después: índices según `EXPLAIN`, CSS/fuentes/JS por módulo y recursos visuales medidos.

Medir también la cercanía entre el servidor de Next y Supabase, errores/reintentos y conexiones móviles. No comparar `next dev` con producción: la compilación en desarrollo puede añadir esperas que los usuarios del despliegue no tienen.

La app no necesita una reescritura, una segunda base ni una nueva infraestructura de caché para iniciar estas mejoras. Los datos privados deben seguir aislados por usuario/rol; cualquier caché requiere ámbito e invalidación definidos.

## Implementación autorizada

- Sesión y perfil se consultan en paralelo; el actor se reutiliza sólo dentro de la petición de React. Cada acción conserva autorización, sesión vigente y rol activo. No se comparte una caché de autenticación entre usuarios.
- Despachos, Elaboraciones y Clientes ejecutan sus lecturas independientes en paralelo. Se conserva la paginación y la consulta dependiente de IDs para pesos/saldos.
- El aviso posterior al guardado consulta el snapshot de stock sin historial.
- Resultados pide inicialmente ventas y costos del mes. Gráficas, precios promedio, desglose unitario e históricos se consultan o montan al desplegar; el histórico completo se conserva bajo demanda, con carga y reintento.
- Vendedor precarga productos, busca clientes desde servidor con espera de 250 ms y hasta 20 coincidencias, y consulta stock/pedidos en paralelo.
- Saldo de comisiones separado de su historial; detalle de stock filtrado por vendedor en SQL. Precarga del detalle sólo por intención de navegación.
- La RPC de costo por kg reutiliza una sola lectura de costos, pesos y producción, manteniendo las fórmulas e importes originales.
- CSS de costos se importa en Resultados y revisión de Costos, no en el layout operativo común.

### Aplicación en Supabase

Ejecutar `supabase/migrations/202612300001_performance_read_models.sql` antes de publicar esta versión. Agrega tres lecturas autorizadas y optimiza una función de informe. No modifica registros ni cálculos comerciales. No fue ejecutada contra la base remota; se prueba con PostgreSQL local aislado mediante PGlite.

### Validación

Comparación automática del JSON de costos anterior/nuevo, incluyendo meses vacíos, falta de pesos y compras excluidas; saldo después de venta cobrada y pago parcial; permisos y aislamiento por vendedor; búsqueda por nombre sin tildes y teléfono local; límite de resultados y ausencia de descarga inicial de clientes. La suite completa también cubre la operativa existente de producción, despachos, entregas, cobros, stock e idempotencia.

Se actualizaron expectativas antiguas de tests sobre Logística, acceso a despachos de Cobranzas y la salida de Mi cuenta del menú principal. No se modificaron esos permisos o menús en esta implementación.

No se incorporaron índices especulativos, saldos materializados ni cambios de fuentes/imágenes. Esas propuestas estaban condicionadas a evidencias de cuello de botella y no son necesarias para esta tanda.

Resultado final: 336 pruebas aprobadas, 0 fallos; ESLint completo sin errores; build de producción con Webpack completado correctamente. No se realizó una prueba manual autenticada en teléfonos ni se aplicó SQL en producción.
