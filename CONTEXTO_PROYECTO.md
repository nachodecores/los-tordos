## Stock dentro del Panel de Control (2026-12-05)

CommercialDashboard integra DairyStock inmediatamente despues de Ventas y antes de graficas, con mismo cliente autenticado y loadDairyStockData en paralelo a reportes. Conserva detalle plegable, apertura, ajustes, comentarios y avisos; stock actual no depende de mes de ventas. id stock con scroll-margin permite enlaces directos.

Se retira /admin/dairy-stock de getPanelContent: desaparece de sidebar y tarjetas Inicio, sin tocar Stock por menor. Pagina antigua reemplazada por redirect /admin/dashboard#stock, no mantiene segunda interfaz. Acciones servidor permanecen en carpeta existente y siguen verificando production.manage; dashboard verifica tambien dairy_customers.manage como antes. Sin SQL ni cambios de datos.

Verificacion: 7 pruebas permisos/comentarios, lint y build aprobados. Navegador con dashboard real y RPC simuladas comprueba orden Ventas-Stock-Graficas, valores85/183, tabla teorica y modal Agregar movimiento, sin overflow320/390/768/1280 ni errores JS.

## Detalle de movimientos dentro de card Stock (2026-12-04)

Boton pasa a Detalle Movimientos y despliega tabla dentro del panel violeta, debajo de la barra de acciones. Valores y etiquetas centrados. Primera fila resaltada Stock teorico actual toma saldos data.provolone/parmesan, no suma del historial ni nuevo movimiento; conserva fila de apertura al final. Pendientes/corte y avisos se mantienen. Barra adaptable en mobile con texto del toggle en dos lineas sin separar botones. Sin SQL. Lint y navegador con acciones simuladas verifican toggle, tabla dentro de card, primera fila118/24 de fixture, todos los td centrados, sin scrollhorizontal320/390 ni errores JS.

## Titulo stock apoyado en panel (2026-12-04)

stock en minuscula, Titan One (next/font solo admin), considerablemente mas grande y a derecha. Titulo h1 accesible con lettering SVG decorativo y baseline y100 en viewBox400x100: evita hueco de metricas tipograficas entre texto y panel. Fuente hereda --font-stock-title. Ancho responsive280..560, margen interior derecho16 por esquina redondeada. Lint/build y navegador con WOFF2 real verificados: gap0 entre SVG y card320/390/1280, sin overflow; captura390 inspeccionada y letras efectivamente apoyadas.

## Acciones de stock al pie del panel violeta (2026-12-04)

Se retira refresh manual. Debajo del dibujo Parme, dentro del panel violeta, linea igual a separacion de productos y barra con Movimientos (flecha desplegable) y Agregar movimiento. Tabla sigue debajo del panel, plegada por defecto y abierta al guardar. Conteo inicial pendiente conserva boton en cabecera hasta cargarlo. Se elimina rama de refresco completo; loadEarlier mantiene paginacion de movimientos. Sin SQL. Lint y navegador confirman ausencia refresh, alternancia tabla y botones en misma linea sin overflow320/390/1280.

## Comentario real de elaboracion en tooltip stock (2026-12-04)

Usuario pide quitar texto de elaboracion4/12 porque comentario debe ser null. Origen del texto era reason automatico Elaboracion del libro, no production_batches.comment. loadDairyStockData ahora consulta comentarios reales de elaboraciones de pagina en una consulta in(ids) con cliente autenticado, usada por pagina y acciones. Agrega campo comment nullable a payload, conserva reason del libro como auditoria. Tooltip de entrada productiva usa solo comment real; null no produce info. Reversiones y manuales conservan motivo. No se borra comentario real ni se modifica DB por esta correccion de lectura.

Como puede haber corte pendiente sin comentario, aviso provisional ofrece botones Revisar elaboracion/despacho que abren controles Antes/Despues aparte del icono info (que sigue limitado a notas no nulas). No reaparece bloque permanente ni columna Estado. Dos pruebas helper, lint y navegador verifican null sin icono y revision de corte operable sin comentario. Sin SQL.

## Tabla stock mobile y avatar de responsable (2026-12-04)

Boton info de fila solo si comentario no es null/undefined ni vacio; ya no aparece por la sola presencia de clasificacion de corte. Comentario inicial conserva nota aportada. Responsable muestra UserAvatar de iniciales con nombre completo en title/aria-label; no existen fotos de perfil ni tabla/campo avatar verificados en repo, no se inventan. Sin responsable usa avatar generico, incluido conteo inicial cuya RPC no expone actor.

Tabla con cinco columnas fijas y anchos responsivos, sin min-width que fuerce scroll. Cabecera Responsable usa icono con nombre accesible, textos largos se ajustan. Verificado navegador real con acciones simuladas, comentario null sin boton, avatares, popup, clasificacion y tabla sin scroll horizontal en320(278/278),390(348/348),768 y1280; sin errores JS. Lint aprobado, no SQL.

## Stock: comentarios por fila, sin columna Estado (2026-12-04)

Se elimina columna Estado y texto secundario de Origen/motivo. Cada fila muestra origen/destino y boton info con reason del libro existente (se conserva DB). Conteo inicial usa nota de Lucas aportada por usuario, antes en info del titulo; se retira boton de cabecera. Sin nueva migracion ni cambios de saldos.

MovementInfo usa portal a body y posicion fija medida, limitada al viewport, para no recortarse por scroll de tabla. Cierra fuera, Escape o al desplazar tabla/pagina; foco accesible. Clase popup con border-box explicito porque portal no hereda box-sizing de admin-root. Control Antes/Despues que aun sea necesario se conserva dentro de info de las filas del dia del corte, no en columna ni bloque separado. Se retiran etiquetas y CSS antiguos de Estado/stock-row-cutoff; inclusion interna se mantiene por calculo de saldo y pendientes.

Lint y navegador con acciones simuladas: conteo, clasificacion desde popup, ajuste negativo, apertura una sola vez, nota inicial visible, sin Estado ni boton en cabecera. Popups completos en320/390px (bordes12..308 y38..378), sin overflow en320/390/768/1280 ni errores JS.

## Apertura visible en libro de stock y corte integrado (2026-12-04)

Se retira bloque separado Movimientos del dia del conteo. Clasificacion Antes/Despues permanece en columna Estado de las filas correspondientes, desplegable, para no perder control de cargas tardias. Advertencia pendiente remite a esa columna.

Historial incorpora fila visual Conteo inicial / Saldo inicial con fecha y cantidades de apertura ya almacenadas. Se agrega una sola vez al final cuando se termina de paginar historico; nunca se inserta movimiento adicional ni se suma otra vez al saldo. Cursor sigue tomando id de movimientos reales. Responsable de esta fila se deja sin dato porque RPC actual no expone actor de apertura, no se inventa. Datos de autor siguen en registro DB e info Lucas aportada por usuario. Sin SQL. Lint y navegador verifican apertura unica, clasificacion desde tabla, ajustes y responsive sin errores.

## Titulo Stock e informacion del conteo (2026-12-04)

Titulo de /admin/dairy-stock es Stock, menu sigue Stock queseria para distinguir minorista. Se retira unidad hormas de indicadores y parrafo generico del conteo debajo. Boton info junto al titulo abre nota textual solicitada: Conteo inicial hecho por Lucas el viernes 4/12/26. Parme179 y provo67, de los cuales6 para fundicion o consumo. Elaboracion de mismo dia no incluida. Es texto de referencia aportado por usuario; este cambio NO inserta ni reemplaza el saldo inicial en DB ni descuenta esas6. Conserva alertas negativas/provisionales y logica de corte existentes. Popup abre con click/tap y cierra con boton, fuera o Escape. Lint y navegador responsive/teclado verificados; sin SQL.

## Stock queseria con siluetas de hormas (2026-12-04)

Resumen cambia a panel violeta con dos filas verticales: Provo primero y Parme debajo, cifras alineadas en misma columna junto a dibujo SVG. CheeseShape dibuja cilindro largo/angosto de Provo y horma ancha/baja de Parme segun referencia fisica del usuario (12diam x30largo; 30diam x18alto). Dibujos vectoriales dorados con sombras, sin assets externos ni dependencias. Nombres de queso solo accesibles, unidad hormas visible. Conserva Sin conteo, saldo provisional y advertencias/acciones/libro sin cambios. Lint aprobado; navegador con acciones simuladas verifica flujo conteo, clasificacion y negativos; filas Provo arriba de Parme, sin overflow320/390/768/1280 ni errores. Inspeccion visual screenshot390px aprobada. No SQL.

## Numeros de indicadores y unidades separadas (2026-12-04)

Vigente: Roboto Flex variable con peso1000 y GRAD150 para cifras, reemplaza Archivo Black. next/font solo layout admin. IndicatorValue separa .indicator-number de .indicator-unit (Arial, peso300, 55% del tamano), mantiene kg despues y UYU antes. Sin datos/Sin conteo/Sin valorar usan fuente normal. Aplicado a resumen Ventas, pesos medios y cantidades stock; tablas y graficas mantienen formato anterior. Redondeos y cifras subyacentes no cambian. Lint y build aprobados; sin SQL.

## Ventas resumidas y tipografia de indicadores (2026-12-04)

Panel de Control comienza con card Ventas (antes Clientes), fondo violeta, totales de kg/facturacion visibles y detalle por cliente plegado. Mes con flechas, pill Parcial/Completo a su derecha. Estado es calendario Uruguay: mes anterior Completo, actual/futuro Parcial; no implica cierre contable ni completitud de cargas, cuyos avisos siguen separados. salesPeriodStatus se calcula en servidor y pasa como prop para evitar diferencias de hidratacion. Totales conservan calculo exacto, precios historicos y UYU sin decimales/kg dos decimales. Detalle tiene padding horizontal8px.

Indicadores numericos usan Archivo Black, next/font/google solo en layout admin mediante variable CSS --font-indicator; no cambia tipografia publica ni numeros de tablas. Dos tarjetas de totales de Ventas violetas con numeros amarillos, segunda alineada derecha. Pesos promedio y stock tambien usan fuente nueva para sus indicadores. Sin SQL. Pruebas de totales y cierre mensual incluido cambio de anio/midnight Montevideo, navegador con detalle plegado/desplegable y responsive aprobados. Lint y compilacion revisados.

## Usuarios con edicion en modal, sin columna Acceso (2026-12-04)

UsersTable pasa a lectura: Nombre (negrita), Correo, Roles y unico icono Editar por fila. Fondo amarillo suave sin inputs ni checkboxes en tabla. Modal nativo permite nombre, roles y Acceso habilitado; correo solo lectura y activacion pendiente dentro del modal. Guarda con updateAccess existente; no se eliminan controles de permisos ni proteccion del ultimo administrador. No se agrega borrado fisico. Invitacion al final conserva flujo existente.

Modal cierra por cruz, Escape o fuera, confirma cambios pendientes, bloquea durante guardado, conserva errores, aviso Guardado desaparece. Datos nuevos del servidor prevalecen sobre copia local; las invitaciones nuevas aparecen tras revalidacion. No SQL. Lint y 21 pruebas auth/permisos aprobadas; navegador con acciones simuladas verifica apertura, validacion/error sin cerrar, guardado, renovacion del listado y sin overflow320/390/768/1280 ni errores JS.

## Inicio con tarjetas y Panel de Control separado (2026-12-04)

/admin es ahora Inicio con tarjetas de secciones del mismo getPanelContent usado por sidebar, omitiendo enlace a si misma. Incluye Mi cuenta. Tres columnas desktop, dos mobile, foco accesible y colores LT. Logo desktop/mobile ya enlaza /admin y PWA mantiene ese arranque. Menu tiene Inicio y Panel de Control como accesos distintos.

Panel de Control se mueve a /admin/dashboard con todos los indicadores existentes y autorizacion production.manage + dairy_customers.manage. Solo esos permisos muestran acceso a dashboard; vendedor/cobranzas ven sus tarjetas habilitadas. Flechas de mes navegan /admin/dashboard?month=...; enlaces historicos /admin?month/income_month/ranking_month redirigen al dashboard solo si usuario tiene permisos. Inicio no carga RPC comerciales.

Verificado lint, build, 8 pruebas de permisos/totales/compatibilidad de mes y navegador aislado con shell/tarjetas reales: 10 tarjetas admin, 3 vendedor, 2 cobranzas; click Panel de Control y logo vuelven a destinos correctos; flechas cambian diciembre a enero en nueva ruta; sin overflow320/390/768/1280 ni errores JS. Sin SQL. Usuario confirma migracion stock aplicada; conteo inicial sigue pendiente.

## Stock queseria: cuenta corriente de hormas (2026-12-04)

Implementada primera etapa en /admin/dairy-stock, menu Stock queseria solo production.manage (hoy admin). No se agrega aun resumen a Inicio ni kg estimados. Usuario pasara conteo inicial de hoy antes de elaboracion; NO precargar cantidades ni asumir saldo cero. Pantalla muestra Sin conteo hasta inicializar.

Migracion APLICADA (confirmada por usuario) 202612040001_dairy_stock_ledger.sql: saldo inicial unico con fecha, libro inmutable de movimientos (dos quesos por fila), clasificacion de movimientos del dia del corte. Triggers transaccionales en production_batches/dairy_dispatches registran entradas/salidas, correcciones como reversa + nuevo y bajas como reversa; solo hormas, no paquetes. Despachos incluyen todos los destinos internos. Cambios solo de kg/comentario no alteran stock. Antecedentes vigentes se copian al libro para poder elegir corte sin modificar originales. No se ejecuta SQL remoto.

Regla clave: fecha de ocurrencia del origen, NUNCA created_at. Fechas anteriores al conteo no afectan saldo aunque se carguen tarde. Mismo dia requiere decision explicita Antes/Despues por registro; mientras falte, saldo provisional y movimiento no incluido. Correcciones de decision llevan version y auditoria. Futuras fechas no afectan saldo actual. Conteo inicial incluye cantidades fisicas; reintentos idempotentes. Se corrige luego con ajuste y motivo, no se pisa apertura.

Movimientos manuales entrada/salida con fecha >= corte y <= hoy Montevideo, queso, hormas y motivo obligatorio; UUID idempotente sin dependencias nuevas. Se permiten negativos con advertencia. Modales guardan/cierran con confirmacion de cambios; historial en lotes50 por id de registro, fecha de ocurrencia visible. Todos los cambios almacenan fecha/hora y actor. Lectura y escritura RPC con chequeo production.manage; tablas RLS y sin permisos directos autenticados/anon. Elaboraciones y Despachos muestran aviso tras guardar o eliminar si saldo negativo o dia del corte por revisar; helper compatible con migracion aun no aplicada.

Verificacion: 28 pruebas dirigidas (incluyen migracion con antecedentes, altas tardias, corte mismo dia, correccion/redatacion/baja, idempotencia, negativos, destinos internos, paginacion, fechas futuras y permisos), lint, build. Navegador aislado con acciones simuladas: apertura100/20, clasificacion suma18/4, salida150 queda -32 y aviso; sin overflow de pagina320/390/768/1280 ni errores JS. Stock por menor y operativa comercial ajena no se modifican.

## Despachos plegables (2026-12-04)

Al entrar solo se despliega la fecha de despacho mas reciente; encabezados anteriores llevan flecha y boton accesible aria-expanded/controls. Un despacho abierto por vez, se puede cerrar todos. Crear una fecha o seleccionar fecha existente despliega esa tabla. Tablas plegadas conservan estado de filas y totales; botones Agregar/Eliminar solo visibles desplegado. Sin SQL ni cambios en orden, datos o permisos. ESLint verificado.

## PWA instalable para gestion (2026-12-04)

Manifest nativo Next en src/app/manifest.js, identidad /admin y arranque /admin, standalone, scope / para mantener login /auth dentro de ventana. Iconos PNG derivados del logo SVG existente (192, 512, maskable512 con margen seguro, apple180), fondo morado. Metadata appleWebApp e icono iOS en layout raiz, idioma es-UY. No service worker ni cache offline de informacion privada; requiere conexion y conserva autenticacion actual. Manifest enlazado automaticamente por Next. Tras desplegar HTTPS: Android Chrome instalar/agregar a inicio; iOS Safari Compartir agregar a inicio y abrir como app. Sin SQL, nuevas dependencias ni notificaciones. Lint e integridad de iconos verificados.

## Elaboraciones: comentario y valores sugeridos (2026-12-03)

Comentario opcional (hasta 1000 caracteres) en tabla y formularios, con ajuste de texto en mobile. Migracion PENDIENTE 202612030001_production_comment.sql: agrega columna y actualiza RPC conservando auditoria, versiones, bajas y comentarios cuando un cliente antiguo omite el campo.

Altas sugieren 1000 litros, 18 Provo y 4 Parme, todos editables. Al abrir alta se consulta la mayor fecha vigente de toda la base (independiente de pagina) y se sugiere el dia siguiente; sin registros, hoy en Montevideo. Edicion conserva valores originales. No se imponen cantidades estandar en DB. Pruebas de migracion, permisos, auditoria, validacion y cambios de mes/anio aprobadas. No se ejecuta SQL remoto.

## Orden de filas de Despachos por kg de Provo (2026-12-03)

Cada tabla de despacho ordena filas de mayor a menor provolone_kg. Pesos nulos/vacios al final, empates conservan orden. Usa registros guardados actuales para reordenar tras editar y tras guardar filas nuevas, con claves estables para conservar estado del modal; sin ordenar durante tipeo. Totales y orden cronologico de tablas no cambian. Encabezado Kg de Provo expone aria-sort descending. Verificado ESLint y navegador con acciones simuladas: orden inicial20/10/null, editar10a30 mueve fila, alta40 se ubica primera. No SQL.
## Acceso interno discreto en web publica (2026-12-03)

Usuario aprueba candado pequeno siempre abajo derecha de ultima seccion Compra. BuyPanel agrega Link /auth/login, aria-label/title Acceso interno, sin precarga. Posicion absoluta respecto de esa seccion, icono18px en area tactil44px, respeta safe-area. Dorado discreto sobre oscuro y morado cuando se invierten colores al final; foco visible por teclado. No flota sobre otras secciones ni cambia WhatsApp. ESLint aprobado. Sin SQL.
## Clientes por mayor sin estado activo/inactivo (2026-12-02)

Usuario retira Estado y variable de clientes mayoristas: todos los clientes registrados estan disponibles. Se elimina columna/checkbox de DairyCustomerTable y formulario antiguo, campo active del payload, consultas/filtros y etiquetas inactivo en Despachos (tabla y paginas antiguas). NO afecta estado de usuarios ni otras tablas.

Migracion PENDIENTE 202612020013_remove_wholesale_customer_status.sql: reconstruye vista dairy_customer_profiles manteniendo security_invoker y permisos, elimina dairy_customers.active, actualiza save_dairy_customer y version vigente save_dairy_dispatch para no consultar columna retirada. Conserva ids, precios, auditoria, despachos y valoraciones historicas; no cambia cifras anteriores. Pruebas migran cliente antes inactivo, conservan precio y snapshot, permiten nuevos despachos sin active, validan versiones, campos extra y permisos. Suites antiguas con corte historico conservan tests del modelo retirado; frontend test actualizado. Lint/compilacion revisados.
## Menu lateral sin Configuracion (2026-12-02)

Usuario devuelve opciones de Configuracion a sidebar: Productos y Usuarios como accesos directos, solo administracion segun permisos catalog.manage/users.manage. Se retira boton Configuracion. Cobertura sigue retirada; no reactivar modulos por referencias historicas. Etiquetas vigentes Stock por menor y Clientes por menor para acceso minorista, Clientes por mayor separado. Mi cuenta permanece abajo via layout existente. Pruebas de menu/permisos aprobadas, sin SQL.
## Clientes y facturacion estimada unificados (2026-12-02, UI vigente)

Usuario retira card Venta bruta estimada; facturacion se muestra como TOTAL al pie de la tabla Clientes del panel, junto a kg totales y porcentaje. Se conserva orden por kg y aviso de valores parciales. Tabla aparece incluso mes vacio con total cero; si todas las cifras son desconocidas no inventa cero y dice Sin valorar/Sin peso. customerTotals suma decimales con BigInt, sin perdida de precision. No se agregan porcentajes individuales redondeados: total100% sobre facturacion conocida positiva.

Un unico selector mensual con flechas (estilo anterior de venta) en encabezado de Clientes reemplaza selector Comparar anterior. Parametro canonico month; incomePeriod acepta enlaces viejos income_month/ranking_month como fallback. Cambio via router.replace sin scroll; mes afecta toda tabla y total, no graficas ni pesos historicos. Se elimina RPC commercial_dashboard de carga de Inicio al resultar innecesaria; el total deriva de mismos datos agrupados de ranking comercial_dashboard_customers, mismos precios historicos/criterios comerciales. No cambia SQL.

Pruebas: sumas exactas grandes, vacio/desconocido/parcial, compatibilidad de parametros; suites ranking/pesos aprobadas, lint y compilacion completa. Navegador con RPC simuladas verifica TOTAL4,00kg/2150UYU/100%, orden por kg, un solo selector, flechas con cambio de anio y anchos320/390/1280. No migraciones nuevas.
## Correccion de hidratacion en titulos SVG (2026-12-02)

Error reproducido en MonthlyChart: title SVG con multiples hijos JSX producia title vacio en renderToString del servidor y texto en cliente. Corregido a una unica cadena template literal, sin ocultar warning ni desactivar SSR. Barras ya usaban cadena unica. Prueba nueva tests/chart-ssr.test.mjs transpila componente real con Next SWC y verifica titulos SSR no vacios en grafica semanal, linea mensual y barras. Navegador aislado renderToString -> parse HTML -> hydrateRoot reproduce error antes y pasa despues: titulos identicos, cero onRecoverableError. No requiere SQL.
## Panel sin filtro general ni rendimiento quesero (2026-12-02)

Usuario acepta eliminar filtro superior. Venta bruta estimada tiene selector de mes DEBAJO del importe, con flechas laterales anterior/siguiente e input mensual nativo, navegacion sin saltar al inicio. Parametro income_month (por defecto mes actual en Montevideo); conserva ranking_month. Ranking mantiene su selector propio y preserva income_month. Antiguos period/from/to ya no se usan en panel; helpers antiguos se conservan por compatibilidad. Graficas historicas no se filtran al cambiar mes. Se retira indicador Rendimiento quesero y encabezado Pesos y rendimiento de UI, sin borrar datos productivos ni funciones historicas.

Pesos promedio ahora TODO el historico de despachos (incluidas internas), ponderados: sum kg conocidos / sum hormas de esas mismas filas con peso. Desconocidos/bajas no aportan numerador ni denominador. Dos cards Provo/Parme con kg a2decimales y cantidad de hormas de muestra. No se elige arbitrariamente ultimos X registros. Nueva RPC comercial_dashboard_historical_weights (nombre exacto en codigo commercial_dashboard_historical_weights).

Migracion PENDIENTE 202612020012_historical_cheese_weights.sql. Pruebas PostgreSQL: ponderacion vs promedio simple, distintos anios, pesos nulos, bajas y permisos. Helpers mes prueban cambios de anio/febrero bisiesto/fallback. Lint y compilacion completa aprobados. Navegador aislado con RPC simuladas y componentes reales verifica posicion selector, flechas, ranking preservado, ausencia filtro/yield, cards historicas y anchos320/390/1280.
## Kg por mes: historico completo y barras apiladas (2026-12-02)

Usuario pide mismos criterios temporales que hormas: TODOS los despachos historicos, de primero a ultimo real, entradas viejas extienden automaticamente hacia atras, sin filtro de periodo. Nueva RPC commercial_dashboard_monthly_all_dispatches() agrupa kg de Provo/Parme de todas las filas no eliminadas, incluidas internas, conserva meses intermedios en cero y pesos desconocidos/parciales como tales. Datos nuevos no alteran funciones anteriores ni indicadores financieros/ranking.

MonthlyChart chartType stacked muestra Provo y Parme como dos segmentos: altura= suma, Total sigue en detalle/tabla accesible pero NO como tercer segmento. Escala kg automatica segun suma, altura 340px. Barras seleccionables por toque/foco/teclado; pesos parciales avisan que barra muestra solo kg conocidos. Primera grafica conserva lineas semanales con eje 0-130, referencias cada10 y altura340px, por instrucciones anteriores. Ambas graficas independientes del filtro, otros indicadores conservan filtro.

Migracion PENDIENTE 202612020011_monthly_all_dispatches.sql. Pruebas PostgreSQL de todo historico, cargas antiguas, internas, bajas, meses vacios, pesos nulos/parciales y permisos; lint y compilacion completa aprobados. Navegador aislado con datos simulados verifica segmentos contiguos y proporcion correcta 10+3=13 sin doble conteo, aviso parcial, teclado y anchos320/390/1280.
## Grafica semanal con TODOS los despachos historicos (2026-12-02, prevalece)

Usuario pide mostrar todos los despachos hacia atras e incluir futuras cargas de despachos viejos segun fecha de despacho, no fecha de ingreso. Primera grafica ahora usa nueva RPC commercial_dashboard_weekly_all_dispatches() SIN parametros de periodo. Desde min(dispatch_date) no eliminado hasta max, sin limite de noviembre2026 ni filtro del panel. Semanas lunes-domingo, ceros intermedios, sin semanas posteriores al ultimo real; se amplian limites automaticamente con cada carga vieja. Series Provo/Parme separadas e incluyen internas como totales de tabla. Graficas/indicadores restantes mantienen filtro original. Texto explicita independencia de filtro. Al actualizar limites de datos se reinicia seleccion al ultimo punto.

Migracion PENDIENTE para usuario: 202612020010_weekly_all_dispatches.sql. No toca datos ni funciones anteriores. Pruebas locales: carga vieja agrega semana inicial, otra fila de misma semana suma, no usa fecha de creacion ni minimo fijo, excluye borrados, ultimo real y permisos. Lint y compilacion revisados en esta entrega.
## Grafica semanal sin semanas posteriores al ultimo despacho (2026-12-02)

Usuario pide ultimo valor correspondiente al despacho mas reciente. Nueva migracion PENDIENTE 202612020009_weekly_last_dispatch.sql reemplaza RPC semanal: fin de serie en semana de max dispatch_date no eliminado dentro del periodo seleccionado; period_end recortado al ultimo despacho real. Mantiene agrupacion semanal (si varias fechas comparten semana suma todas), ceros entre despachos y fecha inicial del periodo. Sin despachos devuelve []; no busca ultimo valor positivo (un despacho de paquetes sin hormas cuenta como ultimo registro con cero hormas). No modifica filas ni otras graficas. Pruebas PostgreSQL: ultimo real vs fechas eliminadas/fuera del periodo, huecos intermedios, periodo vacio y ultimo despacho sin hormas.
## Primera grafica semanal de hormas despachadas (2026-12-02)

Usuario cambia SOLO primera grafica de Inicio: Hormas por semana, series Provo/Parme separadas, fuente totales de tablas Despachos. Incluye TODAS las filas no eliminadas (ventas y salidas internas como Fundicion/Consumo/Fraccionamiento), coherente con pie Totales de cada despacho; nunca suma ambas hormas en una sola serie. Semanas ISO lunes-domingo por dispatch_date; fechas extremas recortadas al periodo elegido, semanas vacias con cero. Periodo por defecto sigue desde noviembre 2026. Kg sigue mensual de ventas a clientes; resto de indicadores conserva criterios comerciales. Nota explicita en grafica/panel distingue fuentes.

Migracion PENDIENTE: 202612020008_dashboard_weekly_dispatches.sql, nueva RPC admin con limite 120 meses y datos exactos en texto. No altera filas de Despachos ni funciones mensuales. MonthlyChart reutilizado con frequency week, etiquetas dd/mm/aa, rango semanal seleccionado y tabla accesible por semana; monthly por defecto preservado.

Verificacion: PostgreSQL compara suma semanal con dispatchTotals, incluye internas, excluye bajas, semanas vacias, limites domingo/lunes, extremos parciales y cambio de anio; kg mensual y permisos intactos. Lint y compilacion completa correctos. Navegador aislado con datos simulados verifica primera grafica semanal, segunda mensual, fechas parciales, seleccion por foco y sin overflow en 320/390/1280.
## Compatibilidad del validador de fechas (2026-12-02)

Al retirar paginacion de Despachos se elimino historyCursor por error; tambien lo usan src/lib/admin/dashboard.mjs y acciones de despacho. Restaurado export con validacion ISO original, manteniendo listado completo sin botones. Prueba especifica del validador y suites del panel aprobadas. No retirar este export sin revisar sus consumidores.
## Despachos: historico completo en una pagina (2026-12-02)

Usuario retira Mas recientes/Despachos anteriores: todos los despachos se listan hacia abajo del mas reciente al antiguo, agrupados por fecha como tablas separadas. Pagina ignora cursor before y deja de renderizar navegacion del historico. loadDispatchHistory recupera TODAS las filas no eliminadas en bloques de 500 para no truncar por limites de Supabase; errores no muestran carga parcial como completa. Pruebas con 1201 filas, orden, fechas completas, ausencia de duplicados, exclusiones y fallo en consulta posterior; ESLint correcto. Sin SQL nuevo. Columna Entrega de Clientes quedo SOLO informativa sin boton Ver pendientes por pedido anterior; simplificacion venta=entrega conversada sigue pendiente de implementar.
## Historial sin botones de paginacion (2026-12-02)

Usuario retira Mas recientes y Mas antiguas de ficha de cliente. Historial conserva orden descendente y bloques SQL de 50: carga siguiente automaticamente al hacer scroll hasta el final, sin truncar compras ni duplicar filas. IntersectionObserver usa contenedor de historial como raiz; error no se interpreta como final vacio. Confirmacion de cobro/entrega espera a que termine lectura para evitar respuestas superpuestas. Sin SQL nuevo. Verificado en navegador aislado con 60 compras: 50 iniciales y 10 al bajar, peticiones [0,50], sin duplicados; lint y compilacion.

Decision comercial conversada antes de este ajuste UI: usuario acepta simplificar a registrar venta al entregar (una sola accion con descuento fisico y deuda pendiente). AUN NO IMPLEMENTADO: codigo sigue registro y entrega separados; al retomar recordar retirar columna Entrega y revisar ventas ya existentes antes de cualquier descuento masivo. No asumir que las ventas previas se entregaron ni descontarlas automaticamente.
## Ficha de cliente en modal y tabla compacta (2026-12-02, UI vigente)

Usuario pide quitar Direccion, Observaciones y Agregado por de tabla y llevar operaciones a Ver. Tabla queda Cliente/Telefono/Entrega/Cobro/Ver; sin edicion en filas. Crear cliente tambien abre ficha modal. CustomerDetailModal muestra datos completos y autor, editar habilita formulario, guardar vuelve a lectura y actualiza fila sin cerrar; botones icono/texto editar/guardar/eliminar, Agregar pedido abre SaleModal sobre ficha y al registrar vuelve, refresca historial y saldos. Agregar pedido es nombre UI para registro de venta existente; no altera reglas ni crea otro modelo pedido. Datos no guardados piden confirmacion al salir; cancelacion de edicion restaura campos. Eliminar confirma y respeta prohibicion SQL de pendientes.

Al pie de ficha queda Historial de compras embebido y con scroll propio (34/38dvh); reutiliza CustomerHistoryModal modo embedded y conserva pago/admin/cobranzas y paginacion. Historial no tiene boton entrega: columna Entrega/Ver pendientes sigue operativa por fuera, segun decision anterior. Cobranzas ficha solo lectura mas confirmacion de pagos; no botones de gestion/pedidos. No se cambia SQL ni permisos.

202612020007 ya aplicada por usuario. Verificado lint/compilacion, navegador con React/CSS reales y acciones simuladas: tabla sin overflow en 320/390/768/1280px, ficha e historial, edicion/guardado y actualizacion fila, pedido anidado y retorno a ficha, alta requiere campos, eliminar cancelado/confirmado, ficha de solo lectura. No migraciones nuevas en esta entrega.
## Entregas operativas desde fila de Clientes (2026-12-02)

Usuario pide venta pendiente visible en fila y accion fuera de Historial. Se agrega columna Entrega con cantidad pendiente y Ver pendientes. Modal Ventas pendientes de entrega ofrece Marcar entregada al vendedor de la venta y a Admin; otros vendedores y Cobranzas solo consultan. Historial sigue mostrando todas las compras y ahora fecha/responsable de entrega; boton entrega solo en modal operativo. Cobro independiente: puede entregarse sin pagar o pagarse antes de entregar. Saldos resumen todas las ventas del cliente sin filtro por vendedor ni cobro.

Migracion PENDIENTE: 202612020007_seller_deliveries.sql. seller_sales agrega delivered_at/delivered_by. Entrega bloquea venta y cuenta, descuenta paquetes FISICOS del stock existente del vendedor/producto; falla atomicamente si falta stock, no descuenta dos veces en reintentos. Movimiento kind delivery con seller_sale_id exclusivo, conserva entregas order_id historicas. Auditoria registra responsable y cantidades. No se reinterpreta stock como pendiente de rendicion; no se implementaron asignaciones nuevas ni comisiones/rendiciones. Stock sigue sin escrituras de asignacion desde UI, ahora muestra tambien entregas nuevas; no reactivar generic stock RPC retirado. Si no hay saldo suficiente se bloquea entrega; siguiente etapa sera permitir asignaciones con rendicion. No crear stock ficticio o ajustar saldo automaticamente.

customer_sale_balances ahora suma pendientes de entrega separadas de pendientes de cobro. Modal consulta RPC filtrada ANTES de paginar; fechas dd/mm/aa. Baja de cliente tambien se bloquea por entregas pendientes aunque ya este cobrado. 202612020006 aplicada segun usuario. Pruebas PostgreSQL: falta de stock sin efectos, entrega unica, prohibicion vendedor ajeno/cobranzas, cobro independiente, auditoria, saldos e historial. Navegador aislado con acciones simuladas verifica acceso por fila, confirmar entrega, quitar pendiente y mantener deuda.
## Cobro e historial dentro de Clientes (2026-12-02)

Usuario aprueba evitar seccion Ventas: tabla Clientes con Cobro (Al dia o Pendiente + suma exacta de TODAS las ventas pendientes, sin filtrar vendedor), Agregar venta e Historial en modal. Historial conserva compras cobradas/pendientes, vendedor, fecha dd/mm/aa, paquetes/kg/importe y referencia/fecha/responsable del cobro. Paginacion de 50 ventas. Todos los vendedores consultan historial compartido; solo Admin/Cobranzas confirman pago completo manual, exigiendo referencia y confirmacion explicita tras constatar ingreso. No se implementaron pagos parciales/reversiones/integraciones. Confirmacion es atomica, auditable e idempotente; nunca modifica stock, entregas ni comisiones. Al dia solo si NO queda ninguna venta pendiente. Fallo al leer saldo muestra no disponible, nunca cero inventado. No se permite eliminar cliente con ventas pendientes.

Nuevo permiso seller_clients.read para admin/reparto/cobranzas separado de seller_clients.manage (solo admin/reparto). Cobranzas accede a Clientes como lectura, historial y confirmacion; sin editar/crear/eliminar contactos ni registrar ventas. Frontend y SQL coinciden. RPC de saldo e historial validan sesion/rol actual y presentan importes como texto exacto. Proteccion de baja en SQL se serializa con altas de venta bloqueando cliente.

Migracion PENDIENTE del usuario: 202612020006_customer_collections.sql. 202612020005_remove_product_status.sql ya corrida segun usuario. Pruebas locales: dos ventas de distintos vendedores, saldo tras primer/ultimo cobro, permisos contra escalacion, reintentos sin doble auditoria, conservar historial y ausencia de stock; navegador aislado con acciones simuladas verifica modal, vendedor sin confirmar y admin devolviendo a Al dia.
## Productos sin estado de habilitacion (2026-12-02, ultima decision)

Usuario retira distincion habilitado/deshabilitado incluso de base. Nueva migracion PENDIENTE 202612020005_remove_product_status.sql elimina SOLO commercial_products.active (no staff_profiles.active ni clientes mayoristas). Se retiran checkbox/columna Estado, validacion active y consultas de stock/catalogo a esa columna. seller_sale_products devuelve TODOS los productos, incluidos antecedentes sin precio; modal muestra aviso si faltan peso/precio, no oculta el producto y no registra una venta sin importe. Al guardar cualquier producto se requieren peso y precio por kg positivos. No modifica precios, registros de producto, ventas o snapshots existentes. Migraciones 202612020003 y 202612020004 ya ejecutadas por usuario. Pruebas PostgreSQL de migracion prueban ausencia de columna, conservacion, catalogo completo, guardado sin active, venta de producto previamente deshabilitado y rechazo de datos incompletos.
## Precio por paquete y registro de venta desde Clientes (2026-12-02)

Usuario aprobo precio calculado peso x precio por kg: referencia inicial 0,450 kg y UYU1000/kg = UYU450/paquete. Nuevos productos precargan esos valores; existentes no se alteran automaticamente. Tabla Productos edita kg (tres decimales) y UYU/kg; precio por paquete calculado y solo lectura. Base conserva gramos y nuevo price_per_kg, calcula unit_price con numeric exacto (centesimos); importes UYU se muestran sin decimales. Al editar productos previos hay que completar precio/kg. No cambiar la web publica ni precios mayoristas.

Desde cada cliente guardado aparece Agregar venta y abre modal: producto habilitado, cantidad de paquetes, kg totales calculados por referencia y editables antes de registrar. Cambiar producto/cantidad vuelve a calcular peso; boton permite restaurar referencia tras editarlo. Importe SIEMPRE paquetes x precio por paquete, NO kilos editados x precio/kg. Venta queda en seller_sales con actor autenticado como vendedor, cliente compartido, copia de contacto/direccion/producto/precios/peso y total. No es borrador y no modifica stock ni confirma entrega/cobro/comisiones. Pago inicial pendiente. Idempotencia por clave estable del modal; versiones de catalogo impiden cambios silenciosos de precio. RPC ofrece catalogo activo limitado a vendedores sin abrir Configuracion. Admin lee ventas, vendedor solo propias, cobranza aun sin acceso en esta etapa. No hay todavia listado/edicion de ventas ni links/pagos; al guardar muestra numero y total.

PENDIENTES de ejecutar por usuario EN ORDEN: 202612020003_package_price.sql y 202612020004_seller_sales.sql. 202612020002_customer_table.sql ya aplicada, segun usuario. Nuevas migraciones no modifican importes historicos ni datos existentes. Pruebas locales cubren formula/versiones/permisos y ventas con kilos corregidos, autor distinto al creador del cliente, snapshots, idempotencia, ausencia de stock/cobro. Modal comprobado en navegador aislado con acciones simuladas.
## Clientes: tabla editable (2026-12-02, ajuste posterior)

El usuario pide los mismos criterios de tablas anteriores: alta y edicion en la propia fila, iconos guardar/editar/eliminar; guardado bloquea campos y aviso desaparece. Se reutiliza CustomerTable, sin modal. Agregado por conserva autoria; clientes compartidos. Eliminar requiere confirmacion y realiza baja logica auditada (deleted_at), conservando direcciones y relaciones historicas; telefono sigue unico incluso en antecedentes. Migracion nueva PENDIENTE: 202612020002_customer_table.sql; la 202612020001 ya fue ejecutada por usuario. RPC delete_seller_customer exige permiso seller_clients.manage y version vigente; guardar rechaza ficha eliminada. Verificados baja/RLS/versiones/conservacion en PostgreSQL local, lint y botones en navegador aislado con acciones simuladas.
# Contexto actual de Los Tordos

## Modelo vigente: vendedores independientes (2026-12-02, prevalece sobre el circuito anterior)

El usuario aprobo iniciar implementacion incremental tras prompt adjunto 93f86c3a-5021-452a-871a-ec6506c408c5 y conversacion. Se retiran mapa, cobertura, reservas y asignacion geografica. Cada vendedor registra clientes (nombre, telefono y una direccion de entrega editable en texto), compartidos entre todos los vendedores, sin propietario ni asignacion; solo se registra quien los agrego y quien modifica la ficha. La comision corresponde al VENDEDOR QUE REGISTRA LA VENTA, no al creador del cliente ni al generador del link. Una venta podra pagarse por enlace de proveedor o transferencia validada por responsable. Cada venta debe conservar su vendedor, precios y direccion acordada aunque luego cambie el cliente.

Regla corregida por usuario: stock fisico baja al entregar; pendiente de rendicion baja al confirmar cobro o devolucion fisica administrativa. Nueva asignacion prohibida mientras pendiente total del vendedor sea mayor que cero. Venta registrada/link abierto no confirma pago. Comision inicial UYU100 por paquete efectivamente cobrado, configurable y con tarifa historica por venta; liquidacion semanal registrada, reversiones auditadas. No se reparto ficticiamente la leche por queso ni se reactivan Fraccionamiento o el antiguo flujo de WhatsApp. Contacto habitual/entrega a cargo de vendedor; Los Tordos cobra y conserva datos.

Conciliacion futura: un cliente puede tener varias cuentas pagadoras asociadas; primera transferencia incluye nombre y preferentemente referencia de venta. Responsable verifica y confirma asociacion con datos realmente disponibles en archivo bancario, no solo por nombre libre. Sistema propone conciliaciones y humano confirma; cuenta conocida no determina por si sola que venta se paga. No asumir que cuenta pagadora es identidad exclusiva de un comprador. Proveedor de pagos y formato bancario aun por elegir/verificar. Ninguna integracion de pagos/webhooks real existe todavia en codigo.

Primera entrega implementada: base compartida de clientes y retiro operativo del reparto anterior. Rol visible Vendedor reutiliza clave tecnica reparto. /admin/customers se llama Clientes y todos los vendedores pueden consultar y editar las fichas. Pantalla movil compacta y modal, direccion requerida sin mapas, telefono global unico. commercial_customers agrega solo created_by; NO seller_id. Antecedentes visibles para vendedores, sin inventar autor. RLS compartida, RPC atomica save_seller_customer de cuatro argumentos con versiones y auditoria; seller_customer_authors devuelve solo nombres e identificadores de autores. Creador inmutable y updated_by registra modificaciones. NO hay aun ventas, enlaces de pago, cuentas bancarias, rendiciones o comisiones nuevas.

Migracion 202612020001_seller_customers.sql ejecutada por usuario. Conserva tablas/datos/coordenadas/historial/stock. Revoca RPC anteriores de reservas/entregas, geografia, guardado de clientes anterior y movimientos genericos de stock. Paginas /admin/orders y /admin/coverage dan404, acciones bloqueadas y menu/Configuracion sin mapas; componentes y Leaflet quedan conservados como antecedentes, sin operativa activa, para limpieza posterior revisada. Stock queda HISTORICO Y SOLO LECTURA en esta primera etapa hasta implementar asignaciones y rendicion; nunca reinterpretar saldo previo como pendiente ni descontar dos veces. La parte productiva/mayorista y su panel se conservan. No ejecutado en Supabase por agente.

Pruebas: suites historicas usan database() con corte 202611300005; nuevas de vendedores y autenticacion usan through202612020001. Matriz frontend/SQL y rechazo de deliveries.*, RLS compartida, autoria inmutable, versiones atomicas, restricciones, revocaciones, conservacion de antecedentes y continuidad productiva/mayorista. Verificacion del modelo compartido: 187 pruebas aprobadas, ESLint sin errores y compilacion de produccion comprobada. Navegador aislado con componentes reales y acciones simuladas: guardado admin/vendedor, autor conservado, direccion requerida, sin selector de propietario ni errores JS; sin overflow a 320, 390, 768 y 1280 px. No confundir regresiones historicas con implementacion de pagos o comisiones nuevas.

## Clientes por menor en suspenso (2026-11-30, antecedente reemplazado por Clientes de vendedores)

Por pedido del usuario se oculta Clientes por menor del menu, se bloquea acceso directo y guardado desde la app. RETAIL_CUSTOMERS_ENABLED=false en src/lib/admin/features.mjs. Codigo, datos, permisos de base e integraciones se conservan; Clientes por mayor sigue disponible. Sin SQL ni migraciones. Recordar esta decision antes de retomar el modulo de menudeo.

## Recordatorio al retomar Fraccionamiento (en suspenso, 2026-11-30)

El usuario pidio dejar Fraccionamiento fuera de la app por ahora. ANTES de volver a implementarlo, recordarle que ya existen codigo, migraciones 202611300001/0002/0003 y registros conservados: fecha, queso, hormas/kg utilizados, fetas y pedazo con paquetes/kg, merma, modal, auditoria y pruebas. No se conecto aun con stock ni traslados. La activacion esta centralizada en src/lib/production/features.mjs (PORTIONING_ENABLED=false): oculta menu, bloquea pagina y acciones de la seccion y oculta fraccionado en tablas/formularios/historial de Despachos. Los valores ocultos se conservan al editar. IMPORTANTE: el destino/cliente "Fraccionamiento" SI se mantiene en Despachos por aclaracion expresa del usuario. No reactivar automaticamente ni borrar tablas/datos. Recordar tambien el plan futuro: fraccionar en queseria, Facu lleva hormas y paquetes a clientes o stock propio en Montevideo; su casa no fracciona. Esta nota prevalece sobre las entradas anteriores que describen la seccion activa.

## Referencias y prioridad

- [Documento maestro](docs/documento-maestro.md): contexto inicial.
- [Actualización del modelo comercial y operativo — 2026-11-13](docs/actualizacion-modelo-comercial-2026-11-13.md): reemplaza las definiciones anteriores incompatibles.
- Las decisiones posteriores aprobadas por el usuario prevalecen. Cada módulo requiere propuesta y aprobación antes de implementarse.

## Estado confirmado

El proyecto conserva el sitio público en Next.js. El tambo se separó como demo para portfolio y respaldo Git privado en carpetas hermanas; ver [separación](docs/separacion-tambo.md). El usuario retiró los objetos ganaderos de Supabase mediante SQL. Las carpetas hermanas no se incluyen en el push del repositorio principal.

La sección /subscriptions y su componente exclusivo se retiraron por aprobación del usuario el 2026-11-11. No ofrecer suscripciones sin una definición comercial nueva.

## Acceso

Supabase Auth utiliza el proyecto existente. El usuario aplicó las migraciones de acceso y confirmó que puede cerrar sesión, ingresar con correo y contraseña y administrar usuarios. El envío de correo sigue usando el servicio de prueba; SMTP para usuarios reales está pendiente.

El 2026-11-12 el usuario decidió retirar completamente el segundo factor. No exigir TOTP, QR ni aplicaciones autenticadoras sin nueva aprobación. Se conservan invitaciones, roles, cuentas activas, validación de sesiones, RLS y auditoría. Ver [autenticación](docs/autenticacion.md).

Los roles implementados todavía incluyen mayorista, que quedó obsoleto para el alcance nuevo. Revisar uso y proponer su retiro antes de modificar cuentas o permisos. No confundir su presencia técnica con una funcionalidad comercial vigente.

## Modelo comercial vigente

- Provolone de aproximadamente 450 g; presentación todavía por desarrollar. Precio y comisión definitiva pendientes. No convertir ejemplos económicos anteriores en parámetros de producción.
- Un canal comercial centralizado: los colaboradores son repartidores autorizados con mercadería propiedad de Los Tordos, no compradores mayoristas independientes.
- Todos los pedidos se registran por WhatsApp empresarial, incluidos clientes captados por repartidores. La web dirige a ese canal; no hay formularios externos de compra.
- Cobertura editable dentro de Montevideo. Reserva libre y atómica, sin territorios ni horarios exclusivos. Prioridades por captación y comisiones de captación no están aprobadas.
- Inventario por repartidor, con movimientos trazables y sin stock negativo. Entregar descuenta cantidades automáticamente.
- Entrega registrada una sola vez: descontar stock, calcular comisión, generar cuenta por cobrar y preparar aviso de WhatsApp. La notificación debe reintentarse sin duplicar operaciones.
- Pago posterior a entrega: opciones de enlace electrónico o transferencia Santander. No exigir comprobantes ni usar QR presencial.
- Confirmación del proveedor de pago mediante integración segura, cuando se elija; las transferencias bancarias siguen requiriendo conciliación humana.
- Comisión preliminar de $100 por paquete entregado, configurable y no definitiva. Falta decidir si se liquida por entregas o por ventas cobradas. No implementar esa decisión pendiente.
- El repartidor no cobra. Los socios pueden intervenir en pedidos y reservas.

## Próximo módulo: panel administrativo

El usuario aprobó esta primera entrega el 2026-11-13 y la estructura visual ya está implementada localmente. Ver [panel administrativo](docs/panel-administrativo.md). No se implementaron los módulos operativos ni se cambió Supabase. Inicio sencillo, acceso destacado al mapa y navegación según permisos. Resúmenes previstos: pedidos sin reservar, reservados pendientes, entregados por cobrar, cobranzas realizadas, stock por repartidor y comisiones acumuladas.

Mientras no existan los módulos operativos, usar estados Próximamente; no inventar cantidades ni presentar controles inactivos como funcionales. No agregar servicios, migraciones comerciales, pagos o automatizaciones dentro de la entrega visual del panel.

No publicar versiones ni cambiar infraestructura sin autorización. No hay aprobación para implementar todas las decisiones del nuevo documento de una vez.

## Plazos y alertas de pedidos — 2026-11-13

[Actualización completa](docs/plazos-alertas-pedidos-2026-11-13.md). Tres límites configurables desde administración: confirmación a reserva, reserva a entrega y entrega a confirmación del pago. Las alertas iniciales se muestran a los socios en el panel e identifican pedido, responsable si lo hay, estado y tiempo transcurrido. Las intervenciones son manuales; no cancelar ni reasignar automáticamente.

Cada cambio de estado registra fecha, hora y responsable. Preparar una evolución hacia notificaciones futuras, sin implementar ahora envíos ni infraestructura adicional. El pedido sin reservar no tiene repartidor asignado; no inventar un responsable.

Revisión del repositorio: todavía no hay tablas, servicios ni pantallas operativas de pedidos; solo acceso, invitaciones y auditoría de usuarios. Propuesta mínima para el módulo de pedidos: fechas de sus hitos, historial de eventos y configuración persistente de los tres plazos; calcular alertas al consultar el panel en la primera versión. Separar estado de entrega y de pago.

Pendientes antes de implementar: valores iniciales y unidades de los plazos, tratamiento de liberaciones/reasignaciones/nuevos intentos de entrega y efecto de cambiar un plazo sobre pedidos existentes. No asumir que la reserva o reasignación reinicia el tiempo. No agregar estos cambios al alcance visual del panel sin autorización.

## Propuesta de módulo comercial — 2026-11-13

El usuario confirmó que solo administración podrá cargar pedidos manualmente como excepción. La compra habitual sigue en WhatsApp. Cada pedido manual registra responsable, fecha y motivo; conserva las validaciones de cantidad, precio y cobertura. Una carga incompleta queda en borrador, fuera del reparto.

Se preparó [la propuesta de productos, clientes y pedidos](docs/propuestas/modelo-comercial.md) y un borrador SQL para revisión, fuera de supabase/migrations y con ROLLBACK. No se aplicó a Supabase ni habilita operaciones comerciales. El próximo alcance propuesto es catálogo, clientes, direcciones y borradores manuales; aún requiere aprobar esta propuesta antes de modificar código de aplicación o crear la migración operativa.

## Módulo comercial 03A implementado localmente — 2026-11-13

El usuario aprobó catálogo, clientes, direcciones y borradores manuales. La implementación está en el panel con permisos comerciales dedicados, exclusivos de administración en esta etapa. Incluye cálculos en servidor, motivo de carga, historial, idempotencia y control de versiones.

[Guía del módulo](docs/modulo-comercial-clientes.md). Migración aplicable: supabase/migrations/202611130001_commercial_drafts.sql, preparada y probada en memoria, todavía no aplicada a Supabase. El borrador de docs/propuestas es un antecedente, no el archivo para ejecutar.

No se precargaron precios, pesos ni comisiones. No se habilitaron confirmaciones, reservas, entregas, cobros ni notificaciones. Esas operaciones siguen pendientes de sus módulos y decisiones comerciales. Pasaron lint, build y 48 pruebas; falta la validación con la base real después de aplicar la migración.

### Moneda única (2026-11-13)

Todas las operaciones comerciales serán en UYU, por decisión del usuario. Sin selector de moneda. Ajuste local y migración 202611130002_uyu_only.sql preparados; aplicación remota pendiente. No convierte importes ni elimina registros. Simplificar a una dirección por cliente se propuso y espera confirmación; aún se conservan varias.

El usuario confirmó una sola dirección editable por cliente. Preparada migración 202611130003_single_customer_address.sql y simplificación de ficha/borrador. No elimina direcciones ni reescribe pedidos. Sustituye la decisión pendiente indicada arriba; aplicación remota pendiente.

### Alcance vigente: sin borradores manuales (2026-11-13)

Esta decisión reemplaza la aprobación anterior de pedidos manuales. El usuario solicita solo agregar y editar clientes desde administración, con una dirección editable. Se retiraron rutas, navegación, formularios, acciones y permisos de borradores. Productos se conserva. Las migraciones hasta 003 fueron aplicadas por el usuario; 004 retira la RPC manual y acceso a tablas de pedidos, sin borrar información. Pendiente de aplicar en Supabase. La creación de pedidos se revisará al implementar WhatsApp.

### Ficha unificada de clientes

Implementación autorizada: un único formulario y guardado transaccional de contacto, dirección y observaciones; mantiene dirección única y control de versiones. Migración 202611130005_customer_form.sql preparada, pendiente de aplicar. El usuario confirmó aplicada 004. El teléfono se ingresa en altas manuales; su captura automática desde WhatsApp corresponde a la futura integración.

### Mapa y cobertura (2026-11-13)

El usuario autorizó continuar con ubicación y cobertura. Preparados mapa Leaflet 1.9.4, una zona comercial general editable solo por administración, punto manual por cliente, clasificación interior/exterior/borde y controles SQL/RLS. Sin geocodificación ni zona precargada. Nueva migración 202611130006_coverage.sql pendiente de aplicar. El usuario verificó funcionando la ficha unificada 005. Guía: docs/mapa-cobertura.md. Sin pedidos ni automatizaciones de WhatsApp en esta entrega.

### Stock por repartidor (2026-11-13)

El usuario confirmó: sin centros de retiro; el aprovisionamiento queda fuera de la app. Solo administración registra entradas y correcciones de stock. Reparto consulta su saldo e historial propios. Se autorizó implementar esta entrega, con saldo por producto, motivo obligatorio en correcciones, responsable, fecha e historial sin edición. Preparada migración 202611130007_courier_stock.sql, pendiente de aplicar. No incluye descuento por entrega todavía. Guía docs/stock-repartidores.md. El usuario verificó mapa/cobertura 006 funcionando; WhatsApp en pausa hasta recuperar el teléfono.

### Roles vigentes (2026-11-13)

El usuario solicita conservar Administración, Reparto y Cobranzas, y retirar Logística y Distribución Mayorista. Se actualizaron opciones de usuarios, matriz de permisos y panel. Migración 202611130008_simplify_roles.sql preparada: conserva cuentas y datos, elimina roles retirados de asignaciones mixtas con auditoría y bloquea la operación si un perfil o invitación quedara sin rol válido. No asigna nuevos permisos automáticamente. El permiso de coordinación de entregas pasa a deliveries.manage, exclusivo de administración. Migración remota pendiente; ejecutar después de 007.

### Pausa del sistema comercial (2026-11-18)

El usuario solicita dejar el desarrollo comercial en standby y pasar a trabajar en la web pública. Antes de ese cambio de foco, autoriza guardar en Git y hacer push del trabajo implementado. El usuario verificó funcionando clientes y cobertura y ejecutó la migración 008 sin reportar errores. La prueba integral de stock con una cuenta de Reparto no fue confirmada. WhatsApp continúa pendiente de recuperar el teléfono. No agregar módulos comerciales mientras se trabaja en la web pública salvo nueva indicación.

### Retomar la app privada (2026-11-18)

El usuario deja en pausa la web publica y retoma la app para los socios. Pendiente inmediato: verificar stock con una cuenta de Reparto, incluyendo aislamiento de saldos e historial y restricciones de escritura. No se confirmo recuperado el telefono de WhatsApp. Proponer el siguiente modulo antes de implementarlo. Los ajustes y el precio/peso comunicados en la web publica no autorizan precargar valores en la base comercial.

El usuario solicita stock como tabla editable de usuarios. Se implementa tabla de repartidores habilitados y cuentas historicas, con saldo cero para combinaciones sin movimientos y edicion dentro de la fila. Reutiliza las operaciones y validaciones existentes; no cambia Supabase ni permite editar el historial.

### Pedidos y reparto (2026-11-19)

El usuario confirma funcionando el stock. Recupero telefono y linea con WhatsApp Business funcionando. Meta: portfolio Los Tordos con Facebook e Instagram, sin cuenta de WhatsApp en la lista; su usuario tiene acceso parcial. Solicitado control total al responsable; pendiente. No migrar ni registrar el numero sin resolver el alta compatible con la app Business.

El usuario aprobo reservas con stock disponible descontando compromisos y fallos que conservan reserva y stock. Se preparan lista/detalle de pedidos, reserva, entrega transaccional con descuento y pago pendiente, intentos fallidos e intervencion administrativa. Sin alta manual ni pedidos ficticios en Supabase. Migracion `202611190001_order_deliveries.sql` preparada, no aplicada remotamente. Guia `docs/pedidos-reservas-entregas.md`. WhatsApp, comisiones y cobranzas operativas siguen pendientes.

El usuario autoriza preparar una muestra manual de clientes y pedidos ficticios y su limpieza. Scripts `supabase/manual/load-demo-orders.sql` y `cleanup-demo-orders.sql`, no ejecutados en Supabase. Requiere cuenta de Reparto de prueba; puede conservar stock previo de otros productos, pero no pedidos ajenos a la muestra. Producto inactivo y contactos sinteticos identificados. La limpieza aborta si hay relaciones con otros pedidos o marcas alteradas. Retirar la muestra antes de habilitar automatizaciones. Guia `docs/prueba-pedidos-ficticios.md`.

### Direcciones y mapa de clientes (2026-11-19)

El usuario aprueba buscar direcciones escritas mediante IDE Uruguay. Se retiran campos de coordenadas de clientes y cobertura. Primera etapa en admin: calle/puerta, resultados y confirmacion visual antes de guardar; aproximaciones senaladas, sin aceptar automaticamente el primer resultado. No hay nuevas claves ni migraciones. Datos existentes y RLS conservados. Busqueda futura por WhatsApp aun pendiente. Guia actualizada en docs/mapa-cobertura.md.

### Separacion de mapas (2026-11-20)

Correccion expresa del usuario: Cobertura se usa exclusivamente por administracion para definir el perimetro, sin marcadores ni listados de clientes. Inicio incorpora mapa operativo de pedidos disponibles/reservados por los permisos actuales. Usa direccion y coordenadas guardadas en el pedido confirmado, nunca la ficha actual del cliente. Se agrupan pedidos coincidentes sin desplazar puntos. Solo se envian al componente datos de mapa, sin telefonos ni importes. No requiere migraciones nuevas. Si se edita Cliente 1, los pedidos ficticios preexistentes conservan su ubicacion simulada; no sincronizarlos automaticamente.

### Configuracion y WhatsApp en pausa (2026-11-25)

El usuario confirma control total del portfolio Meta y avanza al alta de WhatsApp con numero de prueba, pero decide dejar la integracion en standby y continuar la app. No registrar el numero empresarial ni activar mensajes sin retomar esa configuracion.

Se agrupan Cobertura, Productos y Usuarios dentro de Configuracion (`/admin/settings`), exclusiva de administracion con control en servidor. Se conservan las rutas y protecciones existentes de cada modulo y se destaca Configuracion al navegar por ellas. Inicio, Pedidos, Stock, Clientes y Mi cuenta permanecen en la navegacion operativa segun los permisos vigentes. No requiere cambios de base de datos.

El usuario mueve el mapa operativo desde Inicio al comienzo de Pedidos. Inicio queda sin mapa ni sus consultas. Pedidos conserva filtros, enlaces al detalle y permisos; Cobertura sigue exclusivamente para definir el perimetro. Esta ubicacion reemplaza las referencias anteriores al mapa en Inicio.

### Elaboraciones: primera etapa (2026-11-26)

El usuario autoriza avanzar de a una cosa por vez. Se implementa exclusivamente la planilla de elaboraciones para administracion: fecha, litros de leche, hormas de provolone y hormas de parmesano. Permite repetir fechas. Alta y correccion con control de version e historial de responsable, fecha/hora y valores anteriores/nuevos. Migracion 202611260001_production_batches.sql preparada y probada localmente, pendiente de ejecutar en Supabase. No modifica stock ni incorpora pesos frescos.

Etapas futuras, aun sin implementar: entradas por compras de terceros, despachos de hormas/paquetes y fraccionamiento como transformacion que descuenta hormas enteras; no simularlo como cliente o venta. El stock de hormas se medira por unidades y los kg se estimaran posteriormente a partir de promedios ponderados de pesos reales de despacho por tipo de queso. No inventar pesos promedio. Acceso de la quesera pendiente para una etapa posterior. WhatsApp sigue en pausa.

### Clientes de queseria y precios (2026-11-26)

El usuario confirma aplicada la migracion de elaboraciones y verificado el alta y la correccion. Tiene datos reales de noviembre para cargar. Clientes de queseria son una lista independiente de unos 15, distinta de consumidores de venta directa. Autoriza alta, listado y edicion de nombre, activo/inactivo y precios opcionales UYU: provolone/kg, parmesano/kg y fraccionado/paquete. Precios visibles y editables solo por administracion dentro del perfil, nunca en la planilla de despachos. Tablas separadas dairy_customers y dairy_customer_prices con RLS; perfil con importes decimales como texto, guardado transaccional, control de version y auditoria administrativa. Migracion 202611260002_dairy_customers.sql preparada; no ejecutada en Supabase. No se implementan despachos ni ingresos todavia. Los futuros despachos conservaran los precios aplicados para no alterar ventas historicas al editar tarifas. Destinos previstos: cliente, Fundicion (venta a cliente a menor precio), Consumo, Descarte y Fraccionamiento.

### Despachos: primera etapa (2026-11-26)

El usuario confirma funcionando Clientes de queseria y autoriza la planilla de Despachos. Se agrega /admin/dispatches, exclusiva de administracion mediante production.manage. Fecha, cliente/destino, hormas y kg de provolone/parmesano, paquetes y kg fraccionados; sin precios ni importes en listado, formulario o historial operativo. Alta idempotente y correcciones con version e historial. Destinos: Cliente, Fundicion (requiere cliente), Consumo, Descarte y Fraccionamiento (solo hormas retiradas, no paquetes producidos). Kilos pueden quedar pendientes y completarse por edicion. No descuenta stock ni registra cobros.

Tarifas guardadas aparte en dairy_dispatch_valuations, lectura solo administracion mediante dairy_customers.manage. Copia precios del cliente al registrar; ediciones de cantidades conservan tarifas y nombre originales, cambiar cliente/destino toma las tarifas correspondientes. Importes exactos calculados por kg de hormas y paquetes fraccionados, sin presumir peso cuando falta. Fundicion pendiente de valoracion porque no se definio su tarifa reducida; no usa tarifa normal. Movimientos internos no son ventas. Eventos operativos sin precios; auditoria financiera separada en access_audit. Migracion 202611260003_dairy_dispatches.sql preparada, no aplicada a Supabase. Siguiente paso: probar carga/correccion; luego definir saldo inicial y entradas de terceros antes de conectar stock. Para datos historicos las tarifas copiadas son las configuradas al cargar, no una tarifa historica inferida por fecha.

### Selector unico de cliente en Despachos (2026-11-27)

Correccion del usuario: un solo selector Cliente con clientes reales y opciones Fundicion, Consumo, Descarte y Fraccionamiento; no mostrar Destino separado ni exigir un segundo cliente para Fundicion. Se conserva la distincion interna. Migracion 202611270001_dispatch_single_customer.sql preparada: permite Fundicion sin customer_id y conserva registros historicos con cliente asociado. Valoracion de Fundicion sigue pendiente, sin tarifa normal. No modifica stock. Reemplaza el requisito anterior de elegir cliente para Fundicion.

### Planilla editable de Despachos (2026-11-27)

El usuario aprueba interfaz tipo planilla: tabla con Fecha, Cliente, hormas/kg Provo, hormas/kg Parme y paquetes/kg fraccionado. /admin/dispatches ahora permite Agregar fila y guardar individualmente registros nuevos o existentes, sin navegar a otro formulario. Inputs controlados conservan valores ante errores. Cada fila tiene estado de guardado y acceso al historial. Guardado en servidor comprueba production.manage y reutiliza RPC, validaciones, idempotencia y version; no refresca el listado para evitar perder cambios de otras filas. La tabla desplaza horizontalmente en celular. No requiere nuevas migraciones ni cambia stock o precios. Elaboraciones conserva su interfaz actual por ahora.

Despachos (2026-11-27): el usuario solicita fecha comun para tandas semanales. Se agrega Fecha para nuevas filas; elegir una fecha habilita Agregar fila y cada nueva fila copia esa fecha. La fecha individual sigue editable para excepciones. Cambiar fecha de tanda solo afecta filas agregadas desde ese momento, conserva filas anteriores y registros guardados. Sin migraciones nuevas.

### Despachos como tablas por fecha (2026-11-27)

El usuario reemplaza fecha comun sobre tabla unica por Crear despacho: solicita fecha y abre tabla independiente con Agregar fila y guardado por fila. Cada fecha agrupa una tanda, tablas separadas con espacio y orden mas reciente primero. Registros anteriores se agrupan automaticamente por dispatch_date; no se altera la base. La fecha va en el encabezado y se envia oculta por fila; excepciones se cargan creando otra fecha. No duplicar tablas de una fecha ya visible. Una tabla nueva vacia es local hasta guardar su primera fila. Historico navega por cursor de fecha (Despachos anteriores / Mas recientes), cargando completa la fecha de corte para no dividir una tabla entre paginas. Nueva prueba de historico incluye mas de 500 filas por fecha. No requiere SQL nuevo ni cambia stock o valoraciones.

### Eliminar despacho completo (2026-11-27)

El usuario solicita eliminar un despacho (tabla completa de una fecha). Se agrega Eliminar despacho en cada encabezado con confirmacion explicita. Baja logica de todas las filas activas por fecha mediante RPC exclusiva de administracion; conserva filas, valoraciones, eventos y auditoria con responsable. Compara ids/versiones esperados con las filas actuales y bloquea ante cambios concurrentes; usa bloqueo compartido con guardados para evitar inserciones durante la baja. Filas eliminadas no se pueden editar ni reactivar por reintentos. Historico excluye deleted_at no nulo; detalles conservan historial sin formulario de edicion. Las futuras consultas de stock/ingresos deberan excluir despachos eliminados uniendo dairy_dispatches. Se puede crear otra tabla para la misma fecha con nuevas filas. Migracion 202611270002_delete_dispatch.sql preparada, no aplicada a Supabase. No se borran datos fisicamente ni se modifica stock.

Despachos (2026-11-27): filas guardadas bloqueadas por defecto. Botones Guardar y Editar lado a lado; Editar habilita solo esa fila, Guardar exitoso vuelve a bloquearla. Filas nuevas editables hasta primer guardado. Errores mantienen edicion y valores; se conservan controles de version y permisos. Sin cambios SQL.

Clientes de queseria (2026-11-27): el usuario solicita mostrar tres columnas de precios en el listado: Provo/kg, Parme/kg y Paquete. Se usa la vista existente dairy_customer_profiles y formato UYU exacto, Sin definir si falta tarifa. Listado sigue exclusivo de administracion. Esta indicacion reemplaza la restriccion previa de precios solo dentro del perfil para el listado de clientes; la planilla de Despachos sigue sin precios.

### Clientes de queseria editables en tabla (2026-11-27)

El usuario solicita la misma logica de Despachos: Crear cliente agrega una fila editable en la tabla; filas existentes bloqueadas, Editar habilita nombre/precios/estado y Guardar exitoso vuelve a bloquearlas. Se conserva busqueda y paginacion. Usa vista dairy_customer_profiles incluyendo version y nueva Server Action exclusiva de administracion que reutiliza save_dairy_customer. No refresca toda la tabla al guardar para preservar cambios pendientes en otras filas; errores conservan valores y cambios simultaneos se rechazan por version. Se conservan rutas previas de perfil/alta aunque no son necesarias en el flujo de la tabla. No requiere SQL nuevo ni altera precios historicos de despachos.

### Elaboraciones editables en tabla (2026-11-27)

El usuario solicita misma logica de guardado/edicion que clientes de queseria. Registrar elaboracion agrega fila en la tabla con fecha, litros y hormas Provo/Parme; guardadas bloqueadas por defecto, iconos disquete/lapiz para guardar/editar, confirmacion desaparece a los 2,5 segundos y errores permanecen. Server Action exclusiva de administracion reutiliza save_production_batch con version, validaciones e historial. Guardar no navega ni refresca otras filas con cambios pendientes. Se mantiene paginacion y rutas previas de formulario/historial. Sin nuevas migraciones ni movimientos de stock.

Clientes de venta directa (2026-11-27): el usuario pide quitar de la ficha todo lo relacionado al mapa. Se retira AddressLocation, busqueda/confirmacion de ubicacion y mensajes de cobertura/pendiente. Se conservan nombre, telefono, direccion escrita y observaciones. Alta y edicion dejan de consultar commercial_coverage. Coordenadas existentes se conservan internamente al guardar sin cambiar direccion; al cambiar direccion se invalidan como antes. No elimina datos geograficos ni modifica mapa de pedidos/Cobertura. Sin migraciones nuevas.

### Clientes de menudeo en tabla (2026-11-27)

El usuario solicita eliminar la pagina de ficha de cada cliente de menudeo y usar la misma logica de clientes de queseria. /admin/customers permite crear y editar en fila nombre, telefono, direccion escrita y observaciones; iconos guardar/editar, filas guardadas bloqueadas, confirmacion efimera y errores persistentes. Se retiran rutas /admin/customers/[id] y /admin/customers/new y CustomerForm sin usos restantes. Nueva Server Action saveCustomerRow exclusiva de admin reutiliza RPC transaccional y versiones de cliente/direccion. Omite coordenadas del payload: conserva ubicacion existente si direccion no cambia; RPC invalida ubicacion al cambiar direccion. Sin mapa ni migraciones nuevas. Se mantienen busqueda y paginacion; guardar no refresca filas con cambios pendientes. Datos e historial existentes conservados.

Productos (2026-11-27): el usuario pide misma tabla editable que clientes/elaboraciones. Se agrega ProductTable con alta en fila, codigo, nombre, peso nominal en gramos, precio por paquete UYU y estado habilitado. Guardadas bloqueadas; iconos guardar/editar y confirmacion de 2,5 segundos. Se mantiene catalog.manage, RPC save_commercial_product, versiones, validacion de peso/precio para habilitar, busqueda y paginacion. Guardado por fila sin navegacion ni refresco de otras filas. Sin SQL nuevo; las rutas previas de formulario se conservan sin enlaces desde la tabla.

Usuarios (2026-11-27): el usuario solicita misma logica de tablas. Se reemplazan fichas desplegables por UsersTable: nombre, correo de solo lectura, roles y acceso, iconos guardar/editar, filas bloqueadas al guardar y confirmacion de 2,5 segundos. Se reutiliza updateAccess sin alterar autenticacion, RPC, auditoria ni proteccion del ultimo administrador. Invitar permanece como boton separado al final con formulario de invitacion existente. No se agrega alta directa de cuentas ni SQL nuevo. Pruebas de auth/permisos verificadas.

### Fechas uniformes y eliminar elaboraciones (2026-11-27)

El usuario pide dd/mm/aa en toda la aplicacion y tercer boton eliminar registro en Elaboraciones. Se centraliza formatDateOnly y formatDate (con hora donde ya existia) y se agrega DateInput con carga dd/mm/aa, payload ISO y validacion de calendario; anos de dos digitos se interpretan 2000-2099. Se actualizan tablas, encabezados, confirmaciones y formularios/historiales de produccion/despachos; pedidos y stock usan formateador comun. No se cambia almacenamiento ni zona horaria de Montevideo. La papelera de Elaboraciones pide confirmacion, solo admin, valida version y hace baja logica conservando eventos y auditoria. El listado excluye eliminadas y no se pueden editar despues. Migracion 202611270003_delete_production.sql preparada, no aplicada a Supabase. No modifica stock; las futuras cuentas de camara deberan excluir filas eliminadas.

Despachos (2026-11-27): el usuario solicita iconos y eliminar tambien por registro. Filas usan disquete, lapiz y papelera; confirmacion de guardado desaparece a los 2,5 segundos. Papelera por fila con confirmacion, RPC delete_dairy_dispatch_row, production.manage, bloqueo compartido por fecha, validacion de version, baja logica y auditoria sin tocar otras filas/stock/valoraciones. Se conserva eliminacion del despacho completo en encabezado y se actualiza snapshot local al eliminar una fila para poder eliminar luego la tabla completa. Migracion 202611270004_delete_dispatch_row.sql preparada, pendiente de aplicar en Supabase.

Despachos (2026-11-27): se agrega Totales al pie de cada tabla con estilo de encabezado, sumando hormas/paquetes y kg por producto. Deriva de registros guardados y se actualiza al guardar, corregir o eliminar filas, sin contar doble un reintento/edicion. Kilos sumados con milesimas exactas; marca asterisco y nota si hay productos con peso pendiente. No incluye borradores sin guardar ni importa precios. Sin SQL nuevo.

### Login desde telefono por Wi-Fi (2026-11-27)

El usuario reporta pantalla blanca al ingresar credenciales desde telefono. Logs confirman Next bloqueaba recursos dev por hostname LAN y Server Actions recibia Origin null por no-referrer en cabecera y metadata de /auth. Se agrega allowedDevOrigins con IPv4 privadas concretas de interfaces locales al iniciar Next (sin comodines ni allowedOrigins de Server Actions) y se cambia Referrer-Policy/metadata a same-origin: conserva origen en envios internos y no envia Referer a sitios externos. No cambia cuentas, claves, permisos, RLS ni DB. Servidor se reinicio automaticamente al cambiar next.config. IP verificada actual 192.168.1.11:3000. Navegador Edge aislado con JavaScript deshabilitado envio formulario vacio sin credenciales: Origin correcto, respuesta 200, validacion visible, no pantalla blanca. Autenticacion real en el telefono pendiente de reintento del usuario. IP LAN puede cambiar; uso habitual requiere direccion estable HTTPS al desplegar.

### Elaboraciones en celular sin desplazamiento horizontal (2026-11-30)

El usuario pide ver toda la tabla de Elaboraciones dentro del ancho del telefono. Ajuste CSS exclusivo de production-sheet hasta 800px: cuatro columnas Fecha/Litros/Provo/Parme, encabezados que ajustan texto y acciones debajo de cada registro, manteniendo iconos con area de 44x46px. Se retira min-width de tabla y campos en ese ancho; inputs de edicion 16px, guardados 14px. Escritorio y otras tablas conservan su distribucion. Comprobacion de layout en Edge aislado con fixture de la estructura y CSS reales: sin overflow de tabla ni pagina a 320,360,390,414,600 y768px; sin acceder a cuentas ni datos reales. Sin SQL ni cambios de datos.

### Elaboraciones con modal y una sola fila (2026-11-30)

El usuario aprueba reemplazar edicion en fila por modal en Elaboraciones para conservar un solo renglon por registro en mobile. Tabla de lectura con Fecha y Litros abarcando dos alturas de encabezado, Hormas una sola vez agrupando Provo/Parme y un unico lapiz al final. Registrar elaboracion abre modal vacio; lapiz abre datos existentes. Guardar y Eliminar solo en modal; guardar/corregir cierra y ordena tabla por fecha descendente, eliminar conserva baja logica existente. Cruz, click fuera y Escape cierran; si hay cambios pide confirmar descarte y durante guardado no se cierra. Dialog nativo con foco contenido/restaurado y bloqueo de scroll de fondo. Confirmaciones efimeras. No requiere SQL nuevo ni cambia permisos, validacion o stock. Sustituye el CSS mobile anterior de botones en una segunda linea. Layout medido con estructura y CSS reales en Edge aislado a 320,360,390,414,768,1280px: filas de 45px, una sola fila de cinco celdas y un boton de 44px, sin overflow de tabla/pagina/modal. Pruebas de produccion y fechas, lint y build aprobados.

### Modal no abre en Chrome del telefono (2026-11-30)

El usuario informa que ni Registrar ni Editar abren el modal en telefonos; confirma Chrome. Logs muestran origen dev bloqueado tras cambio DHCP a 192.168.1.32, y al diagnosticar no habia servidor escuchando en 3000. Se reinicia npm run dev (sesion 80860) y allowedDevOrigins admite cada IP privada local y su prefijo de tres octetos con ultimo segmento comodin (ej.192.168.1.*) para no bloquear ante DHCP dentro de la misma red. No cambia Server Actions allowedOrigins ni permisos/DB. Pruebas de configuracion actualizadas.

Se realizo ahora prueba funcional del componente ProductionTable React real, empaquetado temporalmente con webpack/SWC instalados y acciones simuladas aisladas; no se usa Supabase ni datos/sesion reales. En navegador Chromium de 390px: clic Registrar abre modal, cruz cierra, Editar abre, Escape cierra; guardar agrega y ordena fila; click externo con cambios permite cancelar o confirmar descarte; eliminar quita solo registro ficticio. Sin excepciones JS. La comprobacion anterior de modal habia sido solo de layout con fixture HTML. Usuario debe cerrar pestana antigua y reabrir por IP actual para cargar scripts del servidor reiniciado.

### Header fijo en mobile (2026-11-30)

En celular (hasta 800px) el panel muestra header fijo con solo logo a izquierda y hamburguesa a derecha. Menu vertical desplegable con Mi cuenta separada; cierra al navegar, tocar fuera, pulsar Escape o pasar a escritorio. Reserva espacio superior para no tapar contenido y bloquea scroll del fondo mientras el menu esta abierto. Desktop conserva sidebar fijo y marca existente. Componentes MobileHeader, AdminShell y AdminNav; estilos en panel.css. Sin SQL ni cambios de permisos. Lint, build y cinco pruebas de permisos aprobados. Prueba funcional aislada con componentes React reales y CSS reales a 320,390,768px: header fijo al desplazar, sin overflow, apertura y cierres correctos; a1280px header oculto y sidebar fijo. Sin excepciones JS ni acceso a datos reales.

### Despachos compactos con modal (2026-11-30)

Se aplica el criterio de Elaboraciones: tabla de lectura con valores centrados, cliente en negrita y un solo lapiz por fila. Agregar fila abre modal; guardar y eliminar quedan dentro del formulario. Cruz, Escape y click fuera cierran con confirmacion si hay cambios; cancelar un alta retira su fila local. Conserva grupos por fecha, totales y RPC existentes, sin SQL nuevo. Tabla sin scroll horizontal a 320,390,768 y1280px comprobada con React y CSS reales en navegador aislado; prueba de abrir, Escape, guardar, agregar/cancelar y eliminar con acciones simuladas aprobada, sin excepciones JS. Lint y 18 pruebas de despachos/totales/eliminacion aprobados.

### Fraccionamiento: registro inicial (2026-11-30)

Nueva seccion /admin/portioning entre Elaboraciones y Despachos, solo production.manage (administracion). Registro interno en queseria: fecha, queso (provolone/parmesano), hormas y kg utilizados, paquetes y kg obtenidos, merma calculada exactamente en SQL. Tabla compacta amarilla, valores centrados, una fila y lapiz; alta/edicion en modal con guardar y eliminar dentro, cruz/Escape/click fuera y confirmacion de cambios. Orden reciente primero, fechas dd/mm/aa y paginacion existente. No registra ventas, flete, ubicaciones ni mueve stocks: se muestra aviso explicito. Fraccionamiento en Montevideo queda fuera del nuevo flujo futuro segun usuario.

Migracion pendiente de ejecutar por usuario: supabase/migrations/202611300001_portioning.sql. Tablas portioning_batches y portioning_batch_events, RLS admin, escrituras solo RPC, versionado, baja logica auditada, clave idempotente para altas y validacion de pesos/cantidades en servidor y SQL. No modifica tablas anteriores ni permisos existentes. Verificado con 147 pruebas locales aprobadas, lint y build; navegador aislado con React/CSS reales y acciones simuladas comprueba tabla sin overflow a320/390/768/1280 y modal en390, apertura/cierre/edicion/guardado/eliminacion sin excepciones JS. No ejecutado contra Supabase.

### Fraccionamiento con fetas y pedazo (2026-11-30)

El usuario confirma ambas presentaciones en una misma jornada. Se conserva entrada de hormas/kg y se agregan resultados fetas/pedazo, cada uno con producto del catalogo, paquetes y kg. Una o ambas presentaciones por registro; campos completos requeridos para cada resultado usado, productos distintos, validacion en servidor y SQL. El catalogo se lee sin precios ni modificaciones, no se infiere presentacion del nombre. Nombres de productos quedan en snapshot historico. Totales y merma calculados en SQL sumando resultados. Tabla compacta con ambos grupos y modal existente, sin cambios de stock/despachos.

Nueva migracion pendiente de ejecutar por usuario: supabase/migrations/202611300002_portioning_presentations.sql, despues de 0001. Columna outputs jsonb, reemplaza RPC de guardado, conserva idempotencia, versionado y auditoria. Registros anteriores quedan outputs null (sin desglose); no se inventan asignaciones. Al editarlos, el formulario muestra total original y pide completar presentaciones. Siete pruebas nuevas cubren migracion sobre datos anteriores, permisos, producto inexistente/duplicados, suma/merma y snapshots; las pruebas SQL iniciales ahora prueban explicitamente la version 0001. Lint y build aprobados. React/CSS reales probados con mocks en navegador aislado: tabla sin overflow a320/390/768/1280 y modal en390 con ambas presentaciones; alta/cierre/edicion/guardado/eliminacion sin errores JS. No ejecutado contra Supabase.

### Fraccionamiento sin selector de Producto (2026-11-30)

Correccion expresa del usuario: formulario con fecha, queso, hormas y kg utilizados; Fetas y Pedazo tienen solamente paquetes y kg. Se retira selector de Producto y lectura del catalogo de esta pagina. El resultado queda identificado por queso y presentacion, sin inferir ni exigir producto comercial. Sigue permitiendo una o ambas presentaciones y calcula merma conjunta. Migracion adicional pendiente para usuario: 202611300003_portioning_simple_form.sql reemplaza RPC sin modificar registros existentes; vinculos anteriores quedan en registros e historial hasta una correccion auditada. No mueve stocks ni altera catalogo. Diecinueve pruebas de fraccionamiento, lint y build aprobados. Modal real verificado con mocks sin selector extra, guardado/cierre/edicion/eliminacion; tabla sin overflow a320/390/768/1280. Supabase no fue modificado por el agente.

### Calendario en todos los campos de fecha (2026-11-30)

DateInput compartido abre calendario nativo al tocar campo o icono. Conserva texto editable dd/mm/aa, seleccion sincronizada en campos controlados/no controlados y envio ISO mediante hidden con el nombre original. Input date accesible sobre el icono permite uso directo y alternativa si showPicker no existe. Estilos en panel.css mantienen area44px y foco visible. Se aplica a Elaboraciones, Despachos (crear y formularios) y Fraccionamiento; busqueda de campos no detecta otros inputs de fecha fuera del componente compartido. Sin migraciones. Lint, pruebas de formato y build aprobados; navegador aislado con componente real verifica clic real invocando calendario nativo, seleccion reflejada como02/12/26 y envio2026-12-02, sin errores JS.

### Inicio: panel comercial y rendimiento (2026-11-30)

Inicio de administracion reemplaza placeholders por panel con periodo (este mes, mes anterior o fechas con calendario), hormas vendidas por queso, kg vendidos por queso, venta bruta estimada UYU y clientes compradores. Solo ventas de hormas a clientes, bajas excluidas; no paquetes, Fundicion ni salidas internas. Importes se calculan en SQL con precios historicos guardados por despacho, redondeo por linea; nunca usa tarifas actuales ni presenta cobros. Pesos o precios pendientes se indican como parciales y no se convierten silenciosamente en ceros. Clientes distintos solo con compra de hormas en el periodo. Otros roles conservan su Inicio y no acceden a RPC financiera.

Por ampliacion del usuario se agregan peso promedio ponderado por horma de Provolone/Parmesano (kg pesados / hormas con peso, solo ventas normales del periodo) y rendimiento quesero ESTIMADO conjunto lt/kg. Produccion estimada = hormas elaboradas por queso del periodo x promedio de despacho de ese queso; litros registrados / kg estimados. No divide leche por kg vendidos, no usa pesos recien elaborados ni asigna litros ficticios por queso. Promedios calculados sin redondeo intermedio para rendimiento; visualizacion peso3 decimales, rendimiento2. Si falta un promedio necesario o no hay elaboraciones, muestra Sin datos. Excluye elaboraciones dadas de baja y fuera de periodo. No es un rendimiento medido por lote y puede variar segun mezcla/edad de despachos.

Migracion pendiente de ejecucion por usuario: supabase/migrations/202611300004_commercial_dashboard.sql; crea RPC commercial_dashboard(date,date), solo permisos production.manage y dairy_customers.manage vigentes, sin alterar datos. Descarte retirado de opciones para nuevos despachos via dispatchDestinationOptions; conserva opcion anterior al corregir un registro historico y etiquetas/datos de auditoria. Fraccionamiento sigue como destino. Sin borrado ni reclasificacion de antecedentes.

Validacion: ocho pruebas especificas del panel aprobadas (sumas, periodos/Montevideo/bisiesto, precios historicos, permisos, pesos faltantes, promedios ponderados/rendimiento). Suite completa166 aprobada antes de agregar las dos pruebas de rendimiento; luego especificas8 aprobadas. Lint y build finales aprobados. React/CSS reales con RPC simulada: siete tarjetas sin overflow a320/390/768/1280; selector personalizado muestra calendarios, sin errores JS. No se consultaron datos reales ni se ejecuto SQL en Supabase. Graficos de evolucion y rankings quedan para pasos siguientes, tal como se propuso empezar solo por indicadores.

### Inicio: graficas mensuales y ranking de clientes (2026-11-30)

El usuario corrige las tarjetas: quiere evolucion mes a mes, hormas Provolone/Parmesano por separado (sin suma de hormas), otra grafica con kg Provolone/Parmesano/Total, y no le interesa indicador de cantidad de clientes. Se reemplazan esas tres tarjetas por dos graficas SVG livianas, sin dependencias nuevas. Periodo inicial Ultimos12meses, opciones mes actual/anterior/personalizado; graficas por mes cronologico, meses sin movimientos en0, limites parciales respetados. Periodo personalizado hasta120meses por limite de visualizacion. Pesos totalmente desconocidos quedan null y huecos, parciales marcados; no se simulan ceros. Tooltip/seleccion por toque/foco/click muestra todos los valores del mes; tabla accesible desplegable por grafica. Mantiene tarjeta de venta bruta estimada y pesos/rendimiento.

Usuario agrega ranking de clientes con selector Rankear por: Kg vendidos o Facturacion estimada. Tabla muestra ambos valores, orden descendente exacto sin perder centavos, desconocidos al final y parciales con aviso. Solo ventas de hormas a clientes del periodo; no paquetes, Fundicion, internos ni bajas. Precios historicos de cada despacho. Clientes inactivos conservan ventas historicas. Etiqueta cliente usa nombre actual. El ranking no representa cobranzas ni factura emitida.

Nueva migracion pendiente de usuario: supabase/migrations/202611300005_dashboard_monthly.sql, agrega RPC commercial_dashboard_monthly y commercial_dashboard_customers. Requiere esquema previo; panel mantiene uso de commercial_dashboard de0004. Ambas nuevas RPC solo admin con permisos production.manage y dairy_customers.manage, sin modificar datos. Pruebas especificas16 aprobadas, lint y build finales aprobados. Navegador aislado con React real y datos simulados: sin overflow a320/390/768/1280; leyendas2y3 series, cambio de ranking correcto, seleccion mensual y tablas funcionan sin errores JS. SQL no ejecutado en Supabase. La propuesta previa de posponer rankings queda reemplazada por esta implementacion autorizada.

### Inicio cronologico desde noviembre de2026 (2026-11-30)

El usuario pide que el primer registro de la grafica sea noviembre2026. Periodo predeterminado history: desde2026-11-01 hasta fin del mes actual en Montevideo, extendiendose automaticamente. Selector indica Desde noviembre de2026; otros filtros explicitos se conservan. Reemplaza Ultimos12meses como apertura inicial. No cambia RPC ni SQL.

### Formato UYU sin decimales y kg con dos (2026-11-30)

Pedido global del usuario: importes UYU sin decimales; kilos exactamente dos cifras tras coma. formatDecimal/formatKg en lib/commercial/format.mjs redondean decimales positivos con BigInt (sin errores binarios ni perdida en importes grandes); formatMoney usa cero decimales. Aplicado a panel, ranking, puntos/tabla/eje de graficas, pesos/rendimiento, despachos (lectura y totales sumados antes de redondear), historial, total de pedidos, precios de productos/clientes mayoristas y precio publico. Conteos enteros y litros conservan su formato propio.

Nuevo DecimalInput compartido para precios y kg: presenta formato al salir y en lectura; durante escritura permite texto decimal. Envia por hidden el valor original intacto si no se edito, evitando cambios silenciosos de tarifas o pesos al guardar otros campos. Modifica solo presentacion, no precision almacenada ni reglas de negocio/migraciones. Verificacion en navegador aislado con componente real: precio395.50 muestra396, kg12.125 muestra12,13; guardado sin cambios conserva originales; editar7,5 muestra7,50 y envia7,5 para validacion normal. Pruebas de formato y totales actualizadas;177 pruebas aprobadas, lint aprobado. Sin SQL.

### Ranking por kg con mes independiente y porcentaje (2026-11-30)

El usuario reemplaza selector Rankear por por mes de comparacion. Tabla queda ordenada por kg descendente, con facturacion estimada al lado y nueva columna % de facturacion. Selector nativo de mes con Comparar usa ranking_month en URL, mes actual de Montevideo por defecto. Consulta RPC ya existente commercial_dashboard_customers solo entre inicio/fin del mes elegido, independientemente del periodo de graficas. Ambos formularios conservan los filtros del otro (period/from/to y ranking_month). Porcentajes sobre suma de importes conocidos del mes, con calculo BigInt en centavos, dos decimales; sin importe o total cero muestra raya. Si hay pendientes, porcentajes y montos parciales se advierten. Se mantienen UYU0 decimales y kg2 decimales. Sin migracion SQL.

Validacion:14 pruebas de ranking/panel aprobadas, lint/build aprobados; navegador aislado con React real y RPC simulada verifica rango del mes correcto (oct2026), ordenkg, participacion45,45%, formulario de mes independiente y sin overflow de pagina a320/390/768/1280. No se accedio a datos reales.

### Cards por queso y rendimiento conjunto separado (2026-11-30)

El usuario pidio inicialmente rendimiento por Provo y Parme. Al aclarar confirma que NO se separan litros por queso, y luego decide mantener el rendimiento como indicador aparte. Estado definitivo: dos cards Provo/Parme con peso promedio propio y cantidad de hormas pesadas; debajo una card de rendimiento quesero CONJUNTO estimado con litros totales y kg elaborados estimados. No se asigna leche proporcionalmente ni se inventan rendimientos individuales. Se conserva calculo RPC0004, formato kg2 decimales, sin SQL nuevo. Reemplaza el armado transitorio con rendimientos individuales Sin datos.

### 05/12/26 � Log�stica y entrega por fila de Despachos
- Nuevo rol `logistica`: consulta Despachos, corrige cliente/cantidades/pesos de filas existentes y marca/desmarca Entregado desde el modal. No accede a precios ni crea/elimina despachos.
- Administraci�n conserva creaci�n y eliminaci�n. Tabla: entregados verde p�lido; checkbox �nicamente dentro del modal.
- Migraci�n pendiente de ejecuci�n manual: `202612050001_dispatch_delivery_logistics.sql`. Marca TODOS los registros existentes entregados; los nuevos tienen default false. La fecha de regularizaci�n no se presenta como fecha real de entrega.
- Cambiar solo Entregado no mueve stock. RPC de guardado con estado es transaccional; control de versi�n, RLS y auditor�a conservados. Selector de clientes por RPC solo id/nombre.

### 05/12/26 � Elaboracion estandar automatica (pendiente activar)
- Al cerrar cada dia habil sin registro: 1000 litros, 18 Provo, 4 Parme. Sabados/domingos solo manual. No hay calendario de feriados: se corrige/elimina la carga si no se elaboro.
- `202612050002_automatic_production.sql` prepara estructura/funcion privada y queda deshabilitado. Luego ejecutar `supabase/manual/enable-automatic-production.sql` para activar Supabase pg_cron cada hora al minuto 5 (primera pasada 00:05 Uruguay).
- Empieza desde la activacion sin rellenar antecedentes. Recupera cierres omitidos desde ese inicio. No recrea bajas intencionales ni duplica registros manuales; si ya existe una carga automatica se edita esa fila.
- Origen automatico explicito, autores null solo en cargas del sistema, eventos y auditoria. No agrega usuarios tecnicos. Stock usa los triggers existentes y se revierte al corregir/eliminar. Modal identifica cargas automaticas.

### 05/12/26 � Panel de Control como entrada unica
- Se retiro Inicio: `/admin` queda solo como redireccion compatible a `/admin/dashboard`, conservando parametros mensuales antiguos.
- Logo desktop/mobile, login y arranque PWA llevan al Panel de Control. Se conserva el id de la PWA para instalaciones existentes.
- El panel incluye accesos a Elaboraciones, Clientes por mayor, Usuarios y el desplegable Ventas Particulares. Pedidos / Despachos mantiene su tarjeta con foto dentro del panel.
- Todos los roles pueden abrir el panel; los indicadores comerciales y stock de queseria se consultan/renderizan solo con production.manage + dairy_customers.manage. Los botones siguen filtrados por permisos. Mi cuenta permanece solo en menus.

### 05/12/26 � Precios de venta ponderados en header
- Se quitaron del panel las cards de pesos historicos y su consulta RPC (la funcion historica se conserva).
- Header mobile: indicadores rotativos cada 6 s desde la derecha, total / Provo / Parme, UYU/kg sin decimales; pulsar pasa al siguiente. Pausa por foco/hover y no rota con movimiento reducido.
- Mes actual por defecto; en Panel de Control sigue el mes seleccionado en Ventas, en otras pantallas usa el actual.
- Solo Administracion (production.manage + dairy_customers.manage), protegido tambien en SQL. No revela precios a Logistica, vendedores o cobranzas.
- Pendiente ejecutar `202612050003_weighted_sale_prices.sql`: suma kg*precio historico / suma kg sobre las mismas lineas validas de ventas a clientes, excluye internos, bajas, fraccionados y datos faltantes. Datos faltantes indican parcial; sin datos no inventa cero.

### 06/12/26 � Prueba estetica Ventas (reversible)
- Diseno abierto sobre fondo claro, sin cards ni marco violeta; indicadores violetas, titulo grande, separadores finos en detalle y clientes por mayor. Interacciones y calculos conservados.
- Estilos aislados en `src/app/admin/sales-editorial.css`, importados desde layout. Se activan SOLO con clase `sales-editorial` en CustomerRanking.
- Para volver al diseno anterior basta quitar `sales-editorial` de ese componente (y opcionalmente el import/archivo CSS). No revertir todo panel.css ni tocar otros cambios.
- Copia previa de CustomerRanking y layout en TEMP `lostordos-ventas-antes-editorial-20261206-014828`.

### 06/12/26 � Ventas en renglones desplegables
- Los indicadores ahora son tres renglones separados por lineas: kg, facturacion y promedio semanal. Kg y promedio semanal despliegan su grafica inmediatamente debajo del renglon, con transicion; facturacion no simula tener contenido anidado.
- Se conserva Detalle por cliente y acceso a Clientes por mayor debajo. Calculos y permisos no cambian.
- Respaldo anterior inmediato: TEMP `lostordos-ventas-antes-renglones-20261206-015353` (CustomerRanking.jsx y sales-editorial.css).
- IMPORTANTE: tras cambiar tambien el marcado JSX, para restaurar las cards originales ya no basta quitar la clase editorial: recuperar CustomerRanking del respaldo `lostordos-ventas-antes-editorial-20261206-014828` y retirar import de sales-editorial.css; aplicar solo si el usuario lo pide y preservando cambios posteriores.

### 06/12/26 � Stock compacto y demanda semanal
- Stock actual compacto: menor espacio vertical e imagenes mas pequenas conservando proporcion, con la logica y movimientos intactos.
- Se agrego WeeklyDemand debajo de Stock y antes de Pedidos/Despachos, misma estetica bordo/amarillo e imagenes. Es el promedio semanal de hormas de las ultimas 3 semanas de la serie hasta el despacho mas reciente (incluye semanas sin despachos y destinos internos, igual al indicador vigente). Si hay menos semanas usa las disponibles y lo indica. No crea movimientos ni reservas.
- Filas visuales compartidas en CheeseQuantities; valores de stock reales y demanda se mantienen separados. No requiere SQL.
- Porcentajes de la torta de ingreso: siempre un decimal con coma.

## Stock de quesería: despacho completo (07/12/2026)
- Migración preparada: `supabase/migrations/202612070001_completed_dispatch_stock.sql`. Aplicación remota pendiente a cargo del usuario.
- Cada fecha de despacho es una unidad: solo descuenta y aparece en movimientos si todas las filas vigentes tienen Entregado marcado.
- El detalle muestra una única fila con la suma de hormas de Provo y Parme; se conserva el libro histórico por fila y sus reversiones.
- Desmarcar una entrega o agregar una fila pendiente retira temporalmente el despacho completo del saldo. Correcciones y eliminaciones recalculan sin duplicar descuentos.
- El corte del conteo inicial se clasifica por despacho completo. No se cargan saldos iniciales ni se eliminan datos.
- Validado en base local aislada: entregas parciales/completas, reapertura, correcciones, bajas, corte, paginación y permisos.

## Costos mensuales (08/12/2026)
- Sección solo admin dentro del Panel de Control, debajo de Ventas y compartiendo el selector mensual. Total desplegable, barras por concepto y tabla con edición en modal y validación por fila.
- Migración preparada: `supabase/migrations/202612080001_monthly_costs.sql`. Pendiente de aplicar en Supabase por el usuario; no se ejecutó contra la base remota.
- 13 conceptos acordados. Leche = litros × $18; Maestra quesera = registros de elaboración × $2.500; Fletes = fechas distintas de despacho × $8.000, independientemente de filas o entregas. Se excluyen registros eliminados.
- Defaults mensuales: Ayudante $60.000 (aportes incluidos), insumos/limpieza $10.000, envases $2.000, electricidad $6.000, gas $4.000, mantenimiento $6.000, alquiler $20.000, administración $12.000, otros $10.000. Compras de quesos sin monto inicial: completar, incluso con cero si no hubo.
- Editar y guardar valida; también se puede validar sin editar. Guarda responsable/fecha y audita. Un cambio de datos de origen invalida una validación automática. Una corrección manual se conserva y puede volver al cálculo sugerido.
- Las tarifas tienen vigencia mensual para poder agregar cambios futuros sin reescribir meses anteriores. No se agregó todavía un editor de tarifas generales.
- Validado con pruebas de cálculos/seguridad en PGlite, comprobación móvil aislada (320/390 px), edición y validación, y build completo.

## Margen e histórico unificado (08/12/2026)
- Renglones del mes: Ventas UYU, Costos UYU y Margen. Margen = ingreso estimado exacto menos costos exactos; admite negativos y se actualiza al editar costos. Se redondea solo al presentar, sin decimales.
- Se quitó el resumen «Estimado · 0/13» del total de costos; se conservan las validaciones por concepto.
- La gráfica mensual de kg se movió a Demanda semanal. «Histórico de despachos» permite elegir Hormas/kg y Semana/Mes; conserva todo el rango histórico y los pesos pendientes.
- Migración pendiente de aplicar por el usuario: `202612080003_weekly_dispatch_weights.sql`, que agrega kg a la RPC semanal existente. No altera datos.
- Promedio de demanda sigue siendo las últimas tres semanas en hormas; los controles cambian únicamente la gráfica del histórico.
- Pruebas: margen exacto positivo/negativo y cifras grandes, datos semanales/mensuales y permisos; navegador móvil aislado verificó las cuatro combinaciones, margen actualizado al editar y ausencia de desborde horizontal.

## Revisión de costos en página propia (08/12/2026)
- El desplegable del indicador Costos conserva solo el gráfico de barras horizontales por concepto y el acceso «Revisar costos del mes».
- La tabla editable y las validaciones se movieron a `/admin/costs?month=AAAA-MM`, protegida por `costs.manage` (solo admin).
- El enlace de vuelta en el header conserva el mes elegido y vuelve al renglón de Costos del panel. Guardar revalida tanto el panel como la página de revisión.
- `CostReview` y `CostEditor` reutilizan la lógica anterior; este cambio no requiere migración.

- Costos: la visualización del desplegable ahora es una torta por concepto, con tooltip de nombre, importe y porcentaje. La revisión sigue en /admin/costs; no requiere SQL.
