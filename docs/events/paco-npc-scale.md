# Escala y arte NPC

Los 7 mapas usan player.height=82. El renderer experimental mide la silueta real de PACO (primer frame frontal), ajusta la altura visible de cada NPC y fija los pies en su línea de apoyo. Conserva colisiones y modo legado. El diálogo alterna habla/reposo y respeta movimiento reducido.

Arte final PNG opcional: `public/events/paco/assets/npc-paper/final/<id>-idle.png` y expresiones `<id>-talk.png`, `<id>-blink.png`, `<id>-celebrate.png`. No mezclar identidades: si falta un estado PNG, conserva su propio idle. La galería compara PACO con cinco NPC. Los PNG generados externamente aún requieren importación. Validación: sintaxis JS; no ejecución en navegador.
