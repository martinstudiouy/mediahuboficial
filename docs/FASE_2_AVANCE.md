# Fase 2 · Avance: cabina estilo consola y módulos de culto

## Qué quedó hecho

- **Cabina del operador rediseñada** con el patrón de los programas de proyección profesionales:
  - Barra superior con íconos y etiquetas.
  - A la izquierda, el orden del servicio con secciones de color y la biblioteca de letras y Biblia.
  - Al centro, una grilla grande de diapositivas con etiquetas de color por grupo (Verso, Coro, Puente…), chips de sección para saltar y un control de tamaño.
  - Abajo, la bandeja de fondos y anuncios.
  - A la derecha, la salida (PGM), los botones de limpiar (Todo, Texto, Fondo, Negro, Logo), lo que sigue (PVW), el temporizador y el mensaje al escenario.
- **Creador de loops** (`/app/medios`):
  - Estilos: aurora, luces, olas, rayos, partículas, horizonte y degradé.
  - Ajustes: paletas, colores, ciclo, densidad, suavidad y viñeta.
  - Cada loop es una función de la fase, así el último cuadro coincide con el primero y no hay salto.
  - Se puede exportar a video 1080p (WebM) para usar en cualquier software.
- **Biblioteca de medios:** imágenes y videos propios (hasta 300 MB) guardados en IndexedDB, disponibles sin conexión, con miniaturas.
- **Anuncios** (`/app/anuncios`):
  - Rotaciones de diapositivas con título, texto, imagen (solo texto / imagen y texto / imagen completa) y fondo propio.
  - Reproducción en bucle con intervalo configurable. Se detiene al proyectar cualquier otra cosa.
- **Vista de escenario** (`/stage`): hora, temporizador, lo que está al aire, lo que sigue y el mensaje del operador.
- **Control remoto** (`/remote`): anterior y siguiente grandes, más limpiar, negro y logo.
  - En modo local funciona entre pestañas del mismo equipo.
  - Con Supabase configurado viaja por Realtime en el canal `live:<espacio>`, desde cualquier celular.
- Encabezados de sección en el orden del servicio (tipo `header`, con color).

**Pruebas:** 46 unitarias y 3 de punta a punta. La nueva prueba cubre el fondo en vivo, el escenario, el remoto, el mensaje, los anuncios y el guardado de loops.

## Lo que falta

| Pendiente | Dónde va |
|---|---|
| Stripe, Mercado Pago y página de precios | Fase 2 (necesita credenciales) |
| Medios, loops y anuncios en la nube (hoy viven en este equipo) | Supabase Storage + tablas sincronizadas |
| Remoto entre dispositivos | Necesita Supabase configurado; luego canales privados con RLS de Realtime |
| Línea de tiempo (cues con audio) | Fase 3 |
| Temas de texto editables por diapositiva | Fase 2 |

## Riesgos

1. **Medios solo locales:** si el culto se opera desde otra computadora, hay que volver a subir los videos. La solución es Storage con caché del día.
2. **Canal Realtime por nombre:** hoy cualquiera con el id del espacio podría escuchar o enviar comandos. Antes de usarlo en producción hay que pasarlo a canales privados con autorización.
3. **Exportar video:** usa MediaRecorder en tiempo real. Anda bien en Chrome y Edge; Safari puede no grabar WebM.
