# Evento PACO · Campus EI V9 (piloto)

Ruta autenticada: `#/events/paco` y tarjeta en Inicio. El piloto se muestra a admin/super_admin; configurar `VITE_PACO_EVENT_ENABLED=true` en un build futuro permite el acceso a colaboradores habilitados. No hay calendario definido todavía.

Los recursos son los 26 blobs originales de la V9 auditada, separados de los scripts para respetar CSP y no incrementar el bundle inicial. El iframe es same-origin y ejecuta código estático propio, sin tokens ni consultas a Supabase. Los archivos estáticos son públicos; la ruta del LMS es la puerta de entrada autenticada, no una barrera de seguridad para los archivos. El progreso local está separado por UUID de usuario, no constituye una autorización ni una clasificación certificada. El acceso directo sin UUID queda en práctica.

No se modifican cursos, navidad, certificados, migraciones ni datos de Supabase. Las misiones siguen siendo prototipos. Antes de activar el evento a todos: revisión visual y manual, pruebas en el build real, guardar partidas y resultados mediante backend autenticado, RLS y tiempos validados en servidor, reglas del ranking, fechas y contenido final. No almacenar tokens en el iframe.
