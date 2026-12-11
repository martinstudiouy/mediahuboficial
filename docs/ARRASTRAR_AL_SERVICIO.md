# Arrastrar al servicio (bloque C)

- Un solo contexto de dnd-kit (`src/components/services/service-dnd.tsx`, `ServiceDndProvider`) envuelve la cabina y la página Letras. Maneja:
  - arrastrar canciones, pasajes (referencia y resultados de búsqueda), archivos, loops y rotaciones desde la biblioteca al servicio;
  - reordenar el servicio (antes lo hacía un `DndContext` propio de `Playlist`; en la página Servicios `Playlist` crea su propio contexto);
  - mover medios a carpetas (chips de carpeta con `useFolderDrop`).
- Sensores: mouse (5 px), dedo (mantener 220 ms) y teclado sólo para reordenar. Los elementos de biblioteca no escuchan teclado para que Enter siga saliendo al aire.
- Lugar exacto: `computeTarget` (mitad de arriba = antes, de abajo = después; sobre un encabezado, abajo = primero de esa sección). Línea `.drop-line`, sección con `data-drop-into`, ítem nuevo con `.item-enter`, tarjeta fantasma `.drag-ghost`.
- Teclado: el botón "+ Agregar al servicio" abre "Agregar en…" (principio o final del servicio o de cada sección).
- Aviso con "Deshacer" (6 s) que saca el ítem agregado.
- Página Letras: botón con el ícono de lista muestra el panel "Servicio" a la derecha (pantallas ≥ 1024 px); se recuerda en `localStorage["mediahub-letras-service"]`.
- Pruebas: `e2e/drag-to-service.spec.ts` (mouse, teclado, Letras y dedo por CDP) y `src/test/drop-target.test.ts`.
