# Cabina con paneles acoplables (bloque 2)

- Componentes: `src/components/presenter/cabin-layout.tsx` (DockedCabin, LayoutMenu, presets) e `inspector.tsx`.
- Librería: react-resizable-panels 4 (Group/Panel/Separator). Teclado: Tab hasta un divisor, flechas para redimensionar, Enter para plegar. Doble clic también pliega.
- Arriba: servicio · diapositivas · inspector · salida. Abajo: biblioteca a todo el ancho.
- Mínimos/máximos: servicio 200 px–45 %, diapositivas ≥25 %, inspector 220 px–35 %, salida 260 px–45 %, biblioteca 150 px–70 %.
- Presets: Clásico, Foco en diapositivas, Biblioteca grande, Con inspector. "Restablecer diseño" vuelve a Clásico.
- La salida ocupa toda la altura a la derecha; la biblioteca llega solo hasta donde empieza la salida (pedido de Martin, 2026-12-11). Los diseños guardados con el formato anterior (sin `o`) se descartan y se usa el clásico.
- Se guarda en `localStorage["mediahub-cabin-layout"]` y, con sesión en la nube, en `user_metadata.mediahub_cabin_layout` (1,5 s de pausa). Otro equipo sin diseño local toma el de la cuenta.
- Menos de 1024 px: paneles apilados con desplazamiento.
- Prueba: `e2e/cabin-layout.spec.ts`.
