# PACO – señalética transparente y animada V2

Redibujo vectorial de las siluetas aprobadas de la lámina conceptual. Los 40 SVG son independientes, transparentes, sin cartelas comunes. Ocho capas vectoriales animables. No son recortes PNG exactos. El motor usa el reloj del render de canvas y curvas cosenoidales continuas, periodo 1800 ms, sin setInterval ni raster por frame. No se garantiza un FPS concreto sin pruebas en dispositivo.

## Uso
- `/events/paco/?qa=1&paper=1&signs=1`: vista de prueba; `&signs=0` recupera señalización anterior.
- `/events/paco/guide-gallery.html`: galería del renderer real, con pausa y selector de estado.
- Las condiciones anteriores de misión se conservan. Nada de estas animaciones altera el estado de puertas, escaneos o recompensas. El escáner animado indica acción disponible; no certifica una lectura. Puerta/ascensor son pictogramas, no el mecanismo del mapa.
- Un objetivo principal, brújula por rumbo, señal local de interacción, destello de objeto solo cerca, estados bloqueado/completado estáticos. No mostrar durante pausa, transición, diálogo o debug. Respetar prefers-reduced-motion.
- Cuatro assets siguen reservados para futuros puntos de uso: ubicación, campus, pista genérica, advertencia.

## Validación
- 40 base assets
- 8 layers
- all files present
- all layer files present
- loop continuity
- movement visible
- door fully opens
- idle door moves less
- locked static
- reduced motion static
- ring pulsing
- scan correct stage
- pickup different stage
- locked piano
- reward status
- direction bounds

Sintaxis JS validada; prueba reproducible `node scripts/test-paco-guide-motion.cjs`. Pendiente validación visual real en los siete escenarios, contraste, rendimiento y móvil. No desplegar automáticamente.
