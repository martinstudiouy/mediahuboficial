# Mediahub 2.0 · Fase 4: loops cinematográficos (M6)

## Qué se entregó

- **Motor WebGL2** (`src/lib/loops/gl-renderer.ts`, `shaders.ts`). Cada capa se dibuja en su propio framebuffer. Después se combinan con su fusión, opacidad y máscara, y al final se aplica el acabado.
  - Hay un solo contexto WebGL compartido para toda la app, así una galería con 30 miniaturas no agota los contextos del navegador.
  - Sin WebGL2 se usa el estilo Canvas 2D más parecido (`FALLBACK_PRESET`).
- **Loop sin corte**: el tiempo entra solo como ángulo 2π·fase.
  - El ruido es simplex 4D sobre un círculo, y los movimientos dan vueltas enteras (`cyc`).
  - Verificado en los 32 presets: el cuadro de la fase 1 es idéntico píxel a píxel al de la fase 0.
- **12 estilos**, cada uno con entre 4 y 8 controles (`STYLE_PARAMS`):
  - rayos de luz, destellos y fugas de luz, bokeh con profundidad, partículas 3D, humo y niebla, nebulosa y estrellas;
  - nubes y amanecer, tinta y fluido, degradé líquido, reflejos de agua, brasas;
  - formas geométricas: círculos, líneas, cruces, polígonos y anillos, con órbita, pulso, rotación o deriva.
- **Hasta 4 capas**, con 6 modos de fusión, opacidad y 7 máscaras.
- **Acabado**: grano, viñeta, aberración cromática, desenfoque, exposición, contraste, saturación, temperatura y 8 looks (LUT procedurales) con intensidad.
- **Cámara virtual** con paneo, zoom que respira e inclinación. La **velocidad general** va de 0,25× a 3× y nunca cambia la duración del ciclo.
- **Ciclo** de 4 a 60 s.
- **Galería de 32 presets** originales, en Adoración, Celebración, Reflexión, Navidad, Pascua y Jóvenes, más la pestaña de los 7 clásicos.
- **Colores de marca** en un clic: toman la paleta del kit de la fase 3 y la rotan entre las capas.
- **Exportar** cuadro por cuadro con WebCodecs (mediabunny, cargado solo al exportar):
  - MP4 H.264 en 1080p o 4K, a 30 o 60 fps;
  - si el navegador no codifica H.264, sale WebM VP9;
  - sin WebCodecs, usa MediaRecorder en tiempo real.
  - Prueba: un MP4 de 1080p30 de 4 s salió en H.264 High, 120 cuadros, verificado con ffprobe.
- **Fluidez**: si la vista baja de 50 fps, la resolución interna baja sola en pasos del 20 %, hasta un mínimo del 50 %. En el editor se avisa: "Resolución interna al N %".
- **Planes**:
  - Free: puede probar los cinematográficos, pero no guardarlos, ponerlos al aire ni exportarlos.
  - Premium: `loops_cinematic`; más de una capa usa `loops_layers`.
  - Pro: 4K usa `loop_export_4k`.
  - Los loops ya guardados se siguen proyectando aunque el plan baje.
- **Compatibilidad**: `LoopConfig.cine` es opcional. Los loops viejos y los de ejemplo no cambian, y la sincronización no necesitó migración porque la configuración ya viajaba como jsonb.

## Pruebas

- `npm test`: 71 pruebas, con 6 nuevas en `src/test/cine.test.ts`.
- e2e: 7 specs. La nueva es `e2e/v2-phase4.spec.ts` (galería, editor de capas, bloqueo en Free y clásicos).
- Los 15 shaders compilan en Chrome (SwiftShader).
- tsc, eslint y `next build` sin errores.

## Lo que falta o queda pendiente

- **60 fps en una laptop media** no se pudo medir acá: el contenedor dibuja por CPU. Hay que probarlo en un equipo real. El escalado automático cubre los equipos lentos.
- Por ahora los LUT son looks propios. Falta poder **subir archivos .cube**.
- El aviso de fluidez aparece en el editor, no en la cabina del operador.
- Exportar en 4K a 60 fps tarda varios minutos y usa mucha memoria (el MP4 se arma en memoria).

## Riesgos

- Las GPU integradas viejas pueden quedar por debajo de 50 fps con 4 capas pesadas (tinta o humo). Mitigación: el escalado automático; además, los presets usan como máximo 2 capas.
- Safari exporta en H.264 solo en versiones recientes; en las anteriores queda WebM o MediaRecorder.

## Siguiente paso

Fase 5: importar desde Canva. Hacen falta las credenciales de la Canva Connect API.
