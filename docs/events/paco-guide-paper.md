# PACO — Señalética Paper Craft

40 SVG (39 pictogramas y un anillo). Preview `?qa=1&paper=1&signs=1`, reversión visual `&signs=0`. Galería `/events/paco/guide-gallery.html`. Se conserva motor de colisiones, progreso y reglas de misión. El manifiesto enumera la condición de cada asset.

- **Objetivo actual** (`objective.svg`): Siguiente paso autorizado, no específico.
- **Ubicación** (`location.svg`): Estación cercana sin actividad específica.
- **Brújula de destino** (`direction.svg`): Objetivo activo fuera de cámara; rotación hacia destino, no ruta.
- **Puerta** (`door.svg`): Entrada interactiva alcanzable.
- **Salida** (`exit.svg`): Salida alcanzable o destino de cambio de escena.
- **Ascensor** (`elevator.svg`): Selector de piso o destino vertical.
- **Escaleras** (`stairs.svg`): Acceso a otro piso cuando se encuentra disponible.
- **Campus** (`campus.svg`): Señal de salida hacia el campus (reserva para cartelería).
- **Biblioteca** (`library.svg`): Entrada a Biblioteca.
- **Taller** (`workshop.svg`): Entrada a Taller.
- **Oficinas** (`offices.svg`): Entrada a Oficinas.
- **Centro de misiones** (`hub.svg`): Entrada al Centro de Misiones.
- **Conversación** (`talk.svg`): NPC alcanzable mediante actorApproach.
- **Interactuar** (`interact.svg`): Acción genérica alcanzable.
- **Examinar** (`inspect.svg`): Objeto investigable cercano.
- **Pista** (`clue.svg`): Pista contextual de Biblioteca; no revela coordenadas.
- **Brillo de hallazgo** (`glint.svg`): Objeto oculto solo al estar en zona alcanzable.
- **Recoger** (`collect.svg`): Partitura descubierta o material habilitado.
- **Música** (`music.svg`): Piano con partituras necesarias o cantante disponible.
- **Milo** (`cat.svg`): Gato visible y alcanzable según el estado del encargo.
- **Manzana** (`apple.svg`): Fruta caída y alcanzable, no antes.
- **Mazo** (`hammer.svg`): Manzano alcanzable y mazo obtenido.
- **Escaneo** (`scan.svg`): Paso de escaneo de etiqueta en logística.
- **Conciliación** (`reconcile.svg`): Paso de conciliación.
- **Empaque** (`pack.svg`): Paso de empaque.
- **Sellado** (`seal.svg`): Paso de cierre de caja.
- **Etiqueta** (`label.svg`): Paso de impresión de etiqueta.
- **Despacho** (`dispatch.svg`): Carga o confirmación de salida.
- **Documento** (`document.svg`): Registro documental o expediente.
- **Evidencia** (`camera.svg`): Paso de fotografía.
- **Tiempo** (`timer.svg`): Medición de tiempo o consulta de tiempos.
- **Verificación** (`verify.svg`): Verificación de evidencia.
- **Proceso** (`process.svg`): Diseño de flujograma.
- **Aprobación** (`approval.svg`): Revisión o aprobación documental.
- **Recompensa** (`reward.svg`): Premio desbloqueado y no reclamado.
- **Bloqueado** (`locked.svg`): Premio no habilitado o piano sin partituras.
- **Completado** (`done.svg`): Medalla ya reclamada o partitura ya recogida.
- **Clasificación** (`ranking.svg`): Consulta de ranking.
- **Advertencia** (`warning.svg`): Reserva para aviso explícito de validación, no automático.
- Anillo: objetivo o punto de interacción válido.

Cuatro pictogramas de reserva: campus, ubicación, pista genérica y advertencia. El resto se integra mediante selectores de objetivo, interacción, hallazgo y brújula; las señales no son rutas navegables. La Biblioteca no revela Milo ni partituras ocultas; se orienta a destinos conocidos. Se conserva modo legado. No incorporar efectos a cinemáticas sin una condición de estado explícita.

Validación: compilación sintáctica de JS y 13 casos de clasificación/posición ejecutados durante creación; pendiente ejecutar pruebas de navegador, revisar escala y oclusiones en siete mapas, dispositivo móvil y accesibilidad del contraste. `node scripts/test-paco-guide-art.cjs` reproduce las pruebas de lógica y existencia de assets. No fusionar ni desplegar hasta QA.
