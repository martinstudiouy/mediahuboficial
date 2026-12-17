# Mejoras · Fase 3: editor tipo Canva, importar de Canva y tercios inferiores

## Lienzo libre (Anuncios)
- `AnnouncementSlide.design` / `Slide.design`: lista de capas (`src/lib/design/types.ts`). Posición y tamaño en % del lienzo 16:9; el texto se mide en cqh. Si una diapositiva tiene `design`, reemplaza título, texto, imagen y stickers.
- Editor: `src/components/design/design-editor.tsx` (lienzo, arrastrar, tiradores, girar, imán con guías, texto con doble clic, atajos, deshacer/rehacer) e `design-inspector.tsx` (propiedades, alinear, repartir, orden y capas).
- Render: `design-layer.tsx` (mismo componente en miniaturas, cabina y salida; animaciones de entrada `design-in-*` en `globals.css`).
- Operaciones puras y conversión desde el diseño rápido: `src/lib/design/ops.ts` (pruebas en `src/test/design.test.ts`).
- Diapositiva nueva = lienzo libre. Las existentes se pasan con "Editar en el lienzo libre"; "Volver al diseño rápido" quita el diseño.

## Plantillas
- 8 diseños de Mediahub en `src/lib/design/templates.ts`, dentro de la ventana "Plantillas" (arriba de las rápidas).
- "Guardar como plantilla" guarda capas y fondo en la tabla `design_templates` (kind `announcement`), sincronizada como el resto de la biblioteca (Dexie v6, `templates`). Migración `20261217160000_design_templates.sql`.

## Importar de Canva
- `src/lib/design/canva-import.ts`: PNG/JPG/WebP/MP4/WebM y PDF (pdf.js, una diapositiva por página, 2560 px). El worker está en `public/vendor/pdf.worker.min.mjs` (copiar de `node_modules/pdfjs-dist/build/` al actualizar pdfjs-dist).
- No usa la API Connect de Canva (requiere credenciales de desarrollador de Canva).

## Tercios inferiores
- `LiveState.lowerThird` (con `hideAt` opcional). 8 estilos en `src/components/design/lower-third.tsx`; cabina: Escena → Tercios (`src/components/scene/lower-third-panel.tsx`). Los guardados van a `design_templates` con kind `lower_third`.
