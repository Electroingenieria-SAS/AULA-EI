# Evento PACO · Campus EI V9 (piloto)

Ruta autenticada: `#/events/paco` y tarjeta en Inicio. El piloto se muestra a admin/super_admin; configurar `VITE_PACO_EVENT_ENABLED=true` en un build futuro permite el acceso a colaboradores habilitados. No hay calendario definido todavía.

Los recursos son los 26 blobs originales de la V9 auditada, separados de los scripts para respetar CSP y no incrementar el bundle inicial. El iframe es same-origin y ejecuta código estático propio, sin tokens ni consultas a Supabase. Los archivos estáticos son públicos; la ruta del LMS es la puerta de entrada autenticada, no una barrera de seguridad para los archivos. El progreso local está separado por UUID de usuario, no constituye una autorización ni una clasificación certificada. El acceso directo sin UUID queda en práctica.

No se modifican cursos, navidad, certificados, migraciones ni datos de Supabase. Las misiones siguen siendo prototipos. Antes de activar el evento a todos: revisión visual y manual, pruebas en el build real, guardar partidas y resultados mediante backend autenticado, RLS y tiempos validados en servidor, reglas del ranking, fechas y contenido final. No almacenar tokens en el iframe.

## Panel de Inicio y pendientes de liberación

- Tarjeta compacta con mapa original, misiones completadas, premios reclamados y posición de la partida en el ranking personal local. Acceso directo; se reanuda el guardado V9. No se presentan clasificaciones corporativas.
- Vista independiente con pantalla completa opcional y regreso al Aula. El cronómetro V9 incluye el tiempo fuera del juego.
- Pruebas automatizadas del adaptador local: `npm run test:paco-progress`. Verificar manualmente a 390 px, escritorio, foco de teclado, regreso al Aula, cambio de cuenta, restauración de partida y los tres premios más el trofeo.
- Bloqueo CI observado en el commit inicial del PR #215: `npm audit --omit=dev --audit-level=high` reporta DOMPurify <=3.4.18 (GHSA-qm7q-q8h9-jg8q y GHSA-hrxw-jjj6-2g2j). Resolver la dependencia y su lockfile con una versión corregida verificada, sin desactivar auditorías. No se cambia la dependencia en este PR de evento.
- Antes de habilitar masivamente: backend autenticado, RLS, ranking y temporización de servidor, reglas y fechas aprobadas, QA de misiones finales y regresión de capacitaciones/Navidad. Mantener piloto en borrador hasta pasar CI.

## V10 — experiencia cinematográfica

- El botón del Inicio solicita pantalla completa nativa en el gesto de usuario; si el navegador no la permite, se mantiene una vista de 100dvh fuera del shell mediante portal. Volver al Aula restaura la navegación.
- Bienvenida en tres capítulos con el arte original del campus, taller y centro de misiones; puede omitirse, adelantarse o navegarse por capítulos. Respeta la preferencia de movimiento reducido. Sin imágenes ajenas ni sonido automático.
- HUD simplificado, controles táctiles, escala de mapa proporcional a la pantalla, seguimiento de cámara amortiguado y animaciones de NPC/premios ajustadas. Las herramientas de diagnóstico solo aparecen con `qa=1` (no constituyen seguridad).
- CI ejecuta `scripts/test-paco-browser.mjs` mediante Chrome real en el preview de producción. Comprueba carga de siete escenarios, ocho NPC, máscaras de colisión, movimiento, reglas de las tres misiones mediante sus diálogos, cambio de piso, premios, ranking, persistencia y layout de 390 px. La navegación manual completa por todos los pasillos y la experiencia autenticada del launcher aún requieren QA visual. Ranking y guardado siguen siendo locales, sin cambios en Supabase.

## V11 — mundo a pantalla completa y diario de aventura

- La tarjeta de Inicio utiliza las clases institucionales `home-development-entry` del propio Aula, ubicada con las otras entradas de formación. No se sobrescriben estilos globales.
- El canvas se adapta a todo el viewport restante, a la izquierda del diario (en móvil, encima). Se mantiene la proporción del mundo con cámara de seguimiento por defecto y vista general explícita; no se modifica la geometría ni las colisiones. Se conserva el progreso V9, migrando la configuración antigua de cámara a exploración.
- El diario obtiene directamente del estado de juego misiones, pasos pendientes, pistas por escenario y recompensas. No hay datos simulados ni conexión a Supabase. La cámara puede mostrar todo el mapa mediante selector (en ese modo, las barras de ajuste son intencionales para no distorsionar el arte).
- CI comprueba que el mundo llena la altura y más del 65% del ancho de escritorio, el panel lateral y pista inicial, y actualizaciones del diario al completar biblioteca y reclamar los cuatro premios, además de los casos V10.

## V12 — inmersión sin paneles permanentes

- Durante la partida se elimina el encabezado exterior, el diario fijo y el HUD rectangular. El canvas ocupa el viewport completo, conserva las proporciones de la escena y presenta solo pausa/configuración en escritorio y controles táctiles cuando corresponden. Las ayudas de interacción siguen siendo contextuales.
- Pausa abre un diálogo modal con objetivos, pasos, recompensas y configuración. La simulación se detiene, se limpian teclas y gestos activos; el tiempo competitivo sigue contando como en V9–V11 para conservar comparabilidad del ranking local. Cámara y sonido se guardan. La salida al Aula usa un mensaje del iframe validado por origen y ventana emisora.
- Se añade cobertura Chromium del viewport completo, HUD oculto, dos controles, apertura y cierre de pausa, configuración, bloqueo de movimiento y proporción móvil. No se modifica el progreso anterior ni el diseño de Inicio V11.

## V13 — profundidad visual

- Se revisaron los siete fondos originales. El arco del campus tenía un contorno incompleto y una profundidad basada en la parte superior del portón. Se traza la silueta del letrero y sus bandas inferiores, columnas y hojas, con profundidad anclada a la base del portón. Se retocan siluetas representativas de biblioteca, taller, oficinas y centro.
- Las máscaras de oclusión recortan únicamente el sprite y la sombra de cada actor, en vez de volver a pintar el fondo encima. Esto conserva los personajes ya dibujados, puertas animadas y premios. Las colisiones y las rutas no se modifican. Los contornos anteriores no retocados se conservan.
- Pruebas Chromium de píxeles: detrás/delante de un objeto por cada escena, contorno inferior del arco, hueco del portón, solapamiento de máscaras y geometría válida. La inspección visual manual de cada objeto en movimiento sigue siendo necesaria para certificar precisión de todos los bordes.

## V14 — precisión de siluetas y regresión de profundidad

- Se amplían contornos de edificios, bancos, mesas, sillas, equipos, pedestales y mobiliario en los siete escenarios. En el campus se ajustan por separado 12 copas, 12 troncos y los ocho faroles según el fondo original. Los recortes no modifican la máscara de colisión.
- Los Path2D inversos se compilan al entrar en el mapa, reduciendo trabajo repetitivo en cada frame de PACO y NPC. Los recortes conservan el orden de profundidad por pies y el fondo/animaciones ya dibujados.
- Chromium verifica el interior opaco de las máscaras muestreables, la igualdad y el cambio de profundidad, el hueco del arco, los espacios entre mobiliario, el cuerpo de los faroles y el suelo alrededor de los árboles. La matriz prueba tres cámaras y cuatro direcciones por escena, tanto en la aparición inicial como en posiciones transitables cerca de objetos representativos. El muestreo de píxeles evita los bordes antialias; no certifica alineación de cada píxel con el arte.
- Persisten máscaras base no retrazadas y contornos poligonales aproximados. Se requiere recorrido visual de todos los bordes y comprobación del rendimiento en dispositivos físicos antes de certificar la fidelidad gráfica completa. No se cambia el ranking local, las misiones, la interfaz, los fondos, los datos o el despliegue de Aula EI.


## V15 — Una luz para Electroingeniería
- Cinemáticas inicial, por misión y final, con arte del propio juego, navegación manual y omisión. Respeta movimiento reducido. No cambia la interfaz permanente del juego.
- Biblioteca: recuperar dos partituras y reproducir fragmentos de Noche de paz y Jingle Bells con el piano. Al completar se habilitan luces y nieve exterior.
- Suministros: caso ficticio L-024 (seis CI-24). Diana (ventas, piso 1), Camilo (taller), Olga (compras, piso 2), recepción y estanterías. B-02 se desbloquea narrativamente tras autorización; no se despacha material en cuarentena. Aparecen nuevos compañeros al finalizar.
- Oficinas: expediente simulado ADM-013, cinco evidencias, tres preguntas de automatización y documentación, aprobación y celebración. Los NPC adicionales reutilizan sprites existentes y se colocan en celdas libres. No hay datos reales ni cambios en Supabase.
- Centro: medallas, trofeo, cinemática final y tiempos por misión y total. Se mantienen partidas completadas de V14; pasos y tiempos parciales anteriores se reinician al migrar a V15. El ranking sigue siendo local, no corporativo.
- Validación pendiente: CI del PR y recorrido manual de los nuevos NPC, efectos de mundo y cinemáticas en escritorio y móvil. B-02 usa bloqueo de interacción; no se modifican mapas ni colisiones.


## V16 — búsqueda interactiva de partituras
- Biblioteca: guía y pistas contextuales, tres objetos pixel art nuevos (pila de libros, banquito auxiliar y caja de adornos) con movimiento animado, colisión dinámica, profundidad, partitura revelada y recolección separada. Se requiere proximidad y espacio libre para moverlos. No se modifica el mobiliario integrado en los fondos originales. Caja final bloqueada hasta recuperar las otras dos partituras.
- El cuaderno conserva las notas encontradas; primer villancico enciende luces y segundo completa la misión e intensifica la nieve. Guirnaldas, árboles iluminados y nieve exterior de tres capas en coordenadas de pantalla. Respeta movimiento reducido.
- Guardado por perfil: conserva misiones completadas, y reinicia únicamente la búsqueda anterior de biblioteca si estaba incompleta. No modifica las misiones 2 y 3, sus tiempos, ranking ni cinemáticas. QA automatizada y revisión visual pendiente.


## V17 — arte navideño original y piloto temporal
- Siete PNG originales transparentes generados para PACO en assets/christmas; recorte de márgenes y caché de sprites a escala en canvas. Guirnaldas, árbol, coronas, regalos y faroles, cofre y partituras. La primera melodía activa el arte iluminado; la segunda aumenta la nieve. Los adornos sobre suelo conservan profundidad y se ubican en zonas no transitables existentes.
- Modo prueba temporal activo: PACO_TEST_MODE en game.js y en player/src/events/paco-progress.js. No se leen ni se escriben guardados anteriores, no se registran rankings; los tiempos y medallas son de sesión. El launcher muestra inicio limpio. No se destruyen partidas antiguas.
- Pausa > Configuración > Gestionar prueba: nueva prueba, reinicio de una misión (preserva las otras), consulta de tiempos. Probar escenarios permite saltar al área sin alterar otras misiones. Recargar comienza de cero. Para liberación final, revisar ambos indicadores PACO_TEST_MODE y decidir migración de partidas; ranking corporativo sigue pendiente de backend autenticado.
- QA: PNG decodificados, encendido progresivo, ausencia de ranking y escrituras de almacenamiento, reinicio individual y global, recarga limpia, regresión de las tres misiones y profundidad. Inspección artística manual pendiente.


### V18 — Integración espacial de la misión musical

- Libros sobre la mesa de lectura, accesibles desde el pasillo occidental, sin colisión adicional en el suelo.
- Banquito auxiliar de recepción con sprite independiente, anclaje de pies, sombra elíptica y colisión durante el desplazamiento.
- La tercera partitura se busca en el pino del campus tras recoger las dos primeras; regreso al piano para activar los villancicos.
- Indicadores discretos únicamente cuando PACO está en alcance; se conserva el modo de prueba sin persistencia.
- Atlas SVG original escrito a mano; no se generan imágenes nuevas mediante IA.

### V19 — Partituras y cantante del campus

- Libros desplazados hacia el borde occidental de la mesa (1058, 532), sin cambiar la colisión del mobiliario.
- PNG transparentes nuevos, generados y reducidos al tamaño pixel-art del juego: partitura y cantante navideño. NPC ubicado con el algoritmo existente de colocación en celdas libres cerca de la biblioteca; entrega directa tras las dos primeras hojas.
- Hallazgo sobre PACO con brillo, elevación, destellos, fanfarria original y diálogo inferior; respeta sonido y movimiento reducido. Se elimina la interacción del pino, conservando la clave interna de progreso `box`.
- Pruebas de navegador actualizadas: interacción accesible con cantante, bloqueo inicial, entrega única y animación de hallazgo. Pendiente revisión visual humana.

### V20 — Concierto en dos actos

- Dos partituras desbloquean Noche de paz (46 notas); después se habilitan los encargos del guía y la bibliotecaria. Milo y la manzana aparecen solo tras aceptar su encargo. Entregarlos desbloquea al cantante en biblioteca. La tercera partitura habilita Jingle Bells (49 notas). No se pierde el avance de una melodía por equivocarse.
- Dos sprites pixel-art nuevos, diario contextual, compañero Milo, piano ampliado, pistas de la siguiente frase y pruebas de progresión, bloqueos, entrega única y reinicios. Conserva modo piloto y misiones restantes.

### V21 — Milo animado y el manzano

- Atlas pixel-art con 16 cuadros, cuatro orientaciones, marcha alterna y parpadeo; Milo sigue las huellas de PACO y respeta el mapa de colisiones. Retrato independiente. Mazo de madera y fruta dibujados como sprites independientes.
- Encargo de manzana: recoger herramienta cerca del taller, acercarse al árbol occidental existente, interactuar y golpear; animación del mazo, impacto, partículas y caída de fruta antes de recogerla. Se impide recoger antes del golpe y se oculta la herramienta tras obtenerla. Reinicios restauran las fases. Pruebas Chromium ampliadas. Revisión artística manual pendiente.

### V22 — Acabado de la misión musical

- Camilo entrega el mazo dentro del taller, con acceso alternativo al diálogo logístico. Se elimina el objeto libre en el campus.
- Punto lateral del manzano seleccionado sobre máscara transitable y por debajo de la copa, marca discreta, validación estricta de proximidad, orientación hacia el tronco, anticipación/impacto/recuperación del mazo, partículas y caída con rebote hasta un punto de recogida distinto y libre.
- Piano con partitura lateral adaptable a móvil, notas de cada acto, progreso y resaltado sincronizado. El jugador interpreta la primera mitad (23 y 25 notas); la segunda mitad se reproduce automáticamente, con teclado bloqueado y avance solo después de terminar. Cerrar el piano cancela la reproducción y permite retomarla al regresar. Conserva los villancicos existentes, modo piloto y demás misiones.
- Pruebas Chromium actualizadas. Inspección visual manual pendiente.

### V23 — Arreglo musical y sonido

- Melodías tradicionales de dominio público en Do mayor, revisadas nota por nota. Noche de paz en 6/8 y Jingle Bells en 4/4; valores individuales, cadencias y acompañamiento original de mano izquierda.
- Síntesis de piano con parciales, decaimiento diferenciado, dinámica, reverberación estéreo y compresión. Web Audio programa el final con reloj de audio, no con intervalos uniformes; partitura y teclas siguen ese reloj. La reproducción se cancela al cerrar el diálogo y el avance manual se conserva. Sin recursos externos ni cambios en las demás misiones.
- Pruebas de consistencia de notas, valores, armonía y calendario. Audición humana pendiente.

### V24 — Dirección visual de interfaces

- Paleta de tinta, latón, pergamino y verde; diálogos con jerarquía contextual, retrato y acción principal, diario y recompensas con sprites propios, mochila de cinco objetos sincronizada con el progreso, ayudas discretas y mapa sin HUD permanente.
- Piano con marco de madera, estados manual/automático, notas y valores rítmicos, controles accesibles y partitura que sigue la reproducción. Adaptación móvil a 390 px y movimiento reducido. Sin cambios en las reglas de las misiones ni en la reproducción de V23.
- Pruebas de estado de mochila, recompensas, partitura y controles. Revisión visual manual pendiente.

### V25 — Taller: el misterio del pedido perdido

Camilo entrega lector, Diana confirma venta y Olga autoriza reserva. Escaneo animado, conciliación numérica, recogida por identificador, empaque, sellado, impresión, carga y salida animada del vehículo. Assets pixel-art independientes y carga superpuesta sobre PACO. Estado persistente, reiniciable y pruebas de bloqueos. Despacho representado en la estación, no mediante nuevo escenario. Revisión visual manual pendiente.

### V26 — Guía de logística paso a paso

- 16 objetivos atómicos derivados del estado, instrucciones en lenguaje directo, panel de ayuda y progreso en el mapa, guía completa a demanda, mensajes grandes al cambiar de objetivo. Una única luz en el NPC o punto interactivo correspondiente y brújula de borde si queda fuera de cámara; orientación por puertas/ascensor entre escenarios (no es un trazado de ruta). Luz desactivable y respeto de movimiento reducido. Prioridad conservadora de las otras misiones. Pruebas de orientación, secuencia y ayuda. Pendiente revisión visual manual.

### V27 — Conversaciones cinematográficas con NPC

- Diálogo inferior de aventura, retrato existente animado, ondas de conversación, texto progresivo con opción de revelar/retroceder/leer toda la conversación de una vez, controles y texto de gran tamaño, soporte para movimiento reducido. Las opciones se muestran al terminar de leer; no se ejecutan al saltar. Camilo y Diana se identifican por nombre también en el mapa.
- Conversaciones específicas por progreso: Camilo, Diana y Olga explican el problema, la acción exacta, el edificio/piso/persona y la siguiente estación. El auxiliar de inventario y NPC de celebración repiten la guía vigente; los NPC de biblioteca, campus y oficinas conservan sus acciones originales y agregan instrucciones. Las confirmaciones logísticas mantienen al interlocutor en escena. No se modifican reglas, tiempos de animación de minijuegos ni partidas persistidas. Los retratos se animan por desplazamiento y señal de voz, sin voz grabada ni sincronización labial. Revisión visual humana pendiente.

### V28 — Documenta el proceso

Cuatro casos seleccionables o asignación aleatoria: atención, incidencias, gestión documental y requisiciones. Expediente, variante de hallazgo, tiempos simulados y orden de tarjetas generados por semilla. Levantamiento (entrevista y registro), verificación (dos imágenes de estaciones virtuales y cronómetro acelerado, contraste), diseño (ordenar actividades y completar plantilla), aprobación (revisión técnica y Gerencia), cinemáticas y recompensa. Se conserva avance de biblioteca/taller y medallas completadas; expediente antiguo de oficinas incompleto requiere comenzar el nuevo flujo. Fotografías del escenario, no cámara real ni datos institucionales reales. Pruebas del caso atención. Revisión visual humana pendiente.

### V29 — Pulido visual 2.5D

Cuatro medallas SVG originales inspiradas en la dirección artística: metal biselado, esmalte, laureles, símbolos y relieve, compartidas por diario, pedestales y presentación de premio. Animación de recompensa, partículas, fanfarria original, sombras de contacto y viñeta sutil. Diálogos con retratos originales, marco ornamental y pergamino; paneles y controles unificados; render de alta densidad limitado a 2560×1440 (o equivalente vertical) y DPR 2. Conserva fondos, sprites originales, máscaras de colisión y progreso. Los PNG conceptuales no pudieron transferirse al repositorio; arte reconstruido como SVG escalable. Pendiente inspección visual humana.

### V30 — Guardado local, revisión final y pulido

Se desactiva el modo temporal en juego y launcher; QA conserva sesiones aisladas. El guardado V9 por perfil vuelve a operar, incluyendo documentos, fotos (metadatos), tiempos, configuración, escena y posición. No se modifica Supabase; no hay sincronización entre dispositivos ni ranking corporativo validado. Vista previa automática desde el launcher para el perfil de superadministrador Juan Esteban Pérez (nombre normalizado, sesión y perfil coincidentes). Usa clave separada final-preview, práctica y sin ranking; salir desde Configuración restaura la partida normal. Se activa todo el estado de las tres misiones y premios, sin falsear tiempos reales. Los archivos estáticos y parámetros URL no son un control de autorización. Mejora resolución seleccionable, cache de viñeta, iluminación final, controles de carrera, foco, contraste y legibilidad. Pruebas Chromium adicionales de persistencia, recarga y aislamiento de vista previa. Revisión visual manual pendiente.

V30 corrección: el cambio de vista final/normal cambia también la query para forzar una nueva instancia (no solo el hash); se valida cada estado del final antes y después de recargar, y se regenera exclusivamente la demostración si está incompleta.

### V31 — Controles y puertas sólidas

Separación de geometría sólida y margen de interacción (56 unidades del mapa) para entradas, salidas, ascensores y escaleras. Solo desde el lado transitable y con línea de aproximación libre. Transición alineada al umbral, cruce únicamente durante fundido opaco y llegada segura. Movimiento por subpasos de 1,75 unidades, animación basada en distancia recorrida, gestión independiente de teclas físicas equivalentes, foco táctil y aviso E/Espacio. Pruebas de margen ampliado, puertas sólidas, cuatro entradas y salidas reales; conserva guardado V30. Inspección manual del arte pendiente.

### V32 — Interacciones coherentes en todo el campus

Se recupera el bloque de definición de NPC/recursos omitido por el cambio de transiciones de V31. Interacción extendida 44 unidades desde estaciones y objetos, 18 adicionales para NPC; se verifica el camino transitable y se priorizan zonas exactas para evitar acciones equivocadas. Colisiones reforzadas con polígonos físicos existentes, huellas de objetos de misión y asistencia de aproximación al manzano sin teletransporte. Marcador contextual ligero, se mantienen reglas de las misiones y guardados. Prueba Chromium de alcance de todas las estaciones y NPC visibles, colisiones y transiciones. Revisión manual pendiente.

### V34 — Biblioteca ampliada

Se mantiene la planta musical original y se añade un segundo mapa jugable de 1408×1056 (archivo y lectura), con arte pixel 2.5D propio en SVG, 8 estanterías, muebles, escalera con peldaños, luz cálida, textura de madera y sombras. La geometría sólida y las siluetas se derivan de las coordenadas del arte, sin modificar el formato de guardado. Milo se traslada al rincón de lectura superior; siguen vigentes los requisitos de las partituras, manzana y cantante. Subida y bajada con transición segura, nuevas pistas y estaciones de consulta. La revisión visual del juego en navegador y el CI siguen siendo requisitos de publicación. Se conserva PACO y la planta original, sin incorporar automáticamente las PR de paper craft pendientes.

V34.1: se sustituye el mobiliario genérico del primer boceto funcional por siluetas recortadas del arte original de la biblioteca (estanterías, mesas, sillas, lámparas, plantas, ventanas y rincón). Se compone una sola vez al cargar, a 1408×1056; se conserva la geometría de tránsito, capas y sombras del nuevo piso. Captura temporal del juego en Chromium para comparar el aspecto real antes de aprobar.


### Distribución de PACO vinculada al release de Aula EI

- Fuente única del juego: `public/events/paco/`. La compilación genera `dist/events/paco/releases/<SHA>/` a partir de esa fuente y publica el identificador `paco_release` en `version.json`. El launcher y la cinemática de Aula EI consumen el directorio del mismo release; todos los scripts y recursos relativos pertenecen a esa versión, sin reutilizar rutas de assets de releases anteriores. La ruta directa histórica contiene la misma compilación actual para compatibilidad, no una versión anterior.
- Biblioteca vigente: sala musical original y galería superior `assets/library-gallery.webp`, geometría y escaleras en `maps.js`, render, transición y búsqueda de Milo en `game.js`. Se eliminan el SVG y compositor del prototipo V34, que no se cargaban en el motor final de Work.
- El smoke test de Chromium recorre la ruta versionada del release, incluidos ascenso y descenso de la biblioteca y las nueve escenas. Los PR experimentales #235, #236 y #237 quedan cerrados sin fusionar; su historial se conserva. No se cambia la clave del progreso local ni el esquema de Supabase.


### V46 — Reconstrucción HD de la planta baja de Biblioteca

- Se conserva íntegra la distribución de la biblioteca anterior: seis estanterías, cuatro salas de lectura, piano, recepción, mesa de libros y pasillos. Se sustituye exclusivamente el sector oriental de la escalera de mano por una escalera de madera fija con pasamanos y peldaños. La nueva lámina `assets/library-ground-hd.webp` (2896×2172) es el fondo único; el recurso anterior `asset-08.webp` se retira de la distribución activa. Las coordenadas lógicas siguen siendo 1408×1056.
- Colisión localizada de la escalera, cinco siluetas independientes de profundidad, ascenso/descenso controlados por trayectorias sobre los peldaños y descansos verificados. El personaje no puede entrar por movimiento libre en la huella de la escalera. Se mantienen el mapa y las reglas de la planta superior, los encargos, el guardado y el resto de los escenarios. Se conserva movimiento reducido.
- Iluminación de ambos pisos horneada a 2× en calidad cinematográfica, luz cálida animada en los peldaños, sombras, rayos, polvo y nieve exterior del motor vigente. CI debe probar el acceso, la geometría, la resolución y el recorrido de Milo; se exportan capturas reales del navegador como evidencia visual de cada ejecución.
