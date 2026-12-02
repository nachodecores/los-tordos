# Ubicación y cobertura

Ubicacion vigente del mapa operativo (2026-11-25): al comienzo de Pedidos, encima de la tabla. Se retiro de Inicio. Se mantienen la separacion de Cobertura y las reglas de permisos y ubicaciones descritas abajo.

## Actualizacion 2026-11-20: busqueda de direcciones y mapa de pedidos

Esta entrega reemplaza los campos numericos de coordenadas por Buscar direccion, opciones de resultado, previsualizacion y Confirmar esta ubicacion. Luego hay que guardar la ficha. Se conserva el ajuste visual sobre el mapa y los puntos ya guardados. Cobertura tambien deja de ofrecer entradas numericas de coordenadas.

La busqueda autenticada usa la API publica de IDE Uruguay desde el servidor: identifica calles en Montevideo y consulta el numero de puerta mediante `find`. No acepta centroides de calles ni localidades como puntos de entrega, ni puertas/departamentos distintos. Aproximaciones y estados desconocidos se senalan para revision. Toda seleccion requiere confirmacion visual; no se geocodifican clientes masivamente ni se envian nombre, telefono u observaciones al proveedor. No se guardan respuestas completas ni se registran direcciones en logs. La proteccion contra rafagas es local al proceso, no una cuota distribuida.

No requiere claves ni migraciones nuevas. Reutiliza columnas, RPC de guardado y RLS existentes. Los resultados solo se guardan tras la confirmacion del administrador y Guardar cliente. Editar la direccion sigue invalidando el punto anterior. Si falla IDE o no encuentra la puerta, se permite dejar pendiente o ajustar visualmente.

Cobertura queda exclusivamente para que administracion defina el perimetro: sin marcadores ni listados de clientes. Inicio muestra pedidos disponibles y reservados mediante las RPC existentes y sus permisos. Administracion ve todos los pendientes; Reparto ve disponibles y reservas propias; Cobranzas no obtiene acceso al mapa por ese rol.

Cada punto usa la direccion y coordenadas del pedido confirmado. Editar la ficha de un cliente no mueve pedidos previos. Los pedidos ficticios conservan sus puntos simulados. Los marcadores abren el detalle de pedido y distinguen disponibles/reservados por texto y color. Si varios pedidos coinciden, se agrupan sin modificar coordenadas y cada uno tiene su enlace. Se pueden filtrar estados y encuadrar todos los puntos. Los popups se crean como texto DOM, sin interpretar HTML de nombres o direcciones. No se transmiten telefonos ni importes al componente del mapa.

La carga recorre paginas de disponibles y reservados, con limite de 500 por grupo y aviso explicito si se supera. Los pedidos sin ubicacion valida se avisan en lugar de dibujar puntos inventados. El mapa no geocodifica clientes ni modifica datos al abrir Inicio. No requiere nuevas migraciones.

Probado con respuestas simuladas para coincidencias, ambiguedad, datos invalidos y marcadores. Comprobacion remota con direcciones publicas, sin usar clientes reales. El circuito autenticado completo queda para probar en el navegador del usuario.

Fuente del servicio: https://www.gub.uy/infraestructura-datos-espaciales/tramites-y-servicios/servicios/servicio-direcciones-geograficas . Documentacion: https://direcciones.ide.uy/swagger-ui.html . La disponibilidad y precision del servicio externo pueden variar.

## Antecedente de la primera entrega

Primera entrega local: una zona comercial general editable y una ubicación manual por cliente. Solo administración puede consultar y modificar esta configuración. No implementa pedidos, reservas, mensajes ni asignaciones a repartidores.

## Activación

Después de 005, ejecutar una sola vez el archivo completo supabase/migrations/202611130006_coverage.sql en SQL Editor de Supabase. No se aplicó remotamente durante el desarrollo. No requiere claves nuevas ni PostGIS. No precarga cobertura, coordenadas, precios o datos comerciales.

1. Recargar el panel y abrir Cobertura.
2. Marcar puntos en orden alrededor del área, terminar el dibujo, habilitar la cobertura y guardar. El mapa inicialmente centrado en Montevideo no define cobertura.
3. Deshacer quita el último vértice; Dibujar de nuevo cambia solo el dibujo local hasta guardar. También se pueden agregar coordenadas manualmente.
4. Abrir un cliente, marcar su ubicación, guardar y recargar para comprobarla.
5. Probar puntos interiores, exteriores y sobre el borde. Se muestran Dentro, Fuera o Sobre el límite: revisar. Sin ubicación o sin una zona activa, la cobertura queda pendiente.
6. Editar la dirección: se quita la ubicación anterior para revisarla. Editar solo contacto u observaciones mantiene una ubicación verificada.
7. Si otro administrador cambió la ficha o zona, recargar antes de guardar. El control de versiones impide sobrescribir cambios silenciosamente.

## Implementación y límites

Leaflet 1.9.4 se carga en el navegador, dentro del panel. El fondo utiliza mosaicos de OpenStreetMap, con atribución visible, caché normal del navegador y referrerPolicy origin en las imágenes. No se envían nombre, teléfono o texto de direcciones al proveedor; este recibe las solicitudes de mosaicos y los datos normales de conexión del navegador. Sin geocodificación, búsquedas de direcciones ni descarga masiva de mapas.

El servicio público de mosaicos es de disponibilidad no garantizada y tiene política de uso. Se puede cambiar mediante NEXT_PUBLIC_MAP_TILE_URL y NEXT_PUBLIC_MAP_ATTRIBUTION, conservando la atribución del proveedor elegido. Reiniciar el servidor/recompilar al modificar estas variables. No se modificó .env.local. Antes de un despliegue de mayor tráfico, revisar proveedor y política.

Fuentes: https://leafletjs.com/reference-1.9.4.html y https://operations.osmfoundation.org/policies/tiles/.

Se admite un perímetro simple de 3 a 100 vértices [longitud, latitud], sin huecos, cruces, puntos repetidos o vértices colineales. Es una zona local: amplitud máxima técnica de 5 grados por eje, coordenadas con seis decimales y latitudes entre -85 y 85 por la proyección del mapa. Estos límites técnicos no habilitan ninguna zona de venta.

La validación se repite en servidor y PostgreSQL. El punto se evalúa con el perímetro vigente; no se guarda una etiqueta de cobertura que quede desactualizada. El borde queda ambiguo para revisión manual. No se modifica ningún pedido existente.

La tabla commercial_coverage tiene RLS, lectura solo para administración y escrituras mediante RPC con verificación de sesión, cuenta activa y permisos. Los cambios de zona registran responsable, fecha, estado previo y nuevo en access_audit. La ficha unificada guarda coordenadas verificadas manualmente con las mismas protecciones transaccionales y de versión. commercial_point_coverage realiza la comprobación en PostgreSQL; no se expone acceso anónimo ni a WhatsApp en esta etapa.

## Verificación

Pruebas PostgreSQL aislado y JavaScript: geometrías inválidas, zonas cóncavas, límites, interior/exterior, permisos por rol, desactivación, versión, auditoría y guardado/invalidation de coordenadas. Las pruebas anteriores de clientes, catálogo y autenticación siguen activas. Falta la revisión visual y el circuito autenticado en el navegador del usuario, después de aplicar la migración.
