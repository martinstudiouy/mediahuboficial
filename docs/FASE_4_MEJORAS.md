# Fase 4 de mejoras: pantallas en otros dispositivos, OBS y letras sobre cámara

## Qué hay
- **Pantallas y OBS** (botón "Pantallas" en la barra superior). Crea enlaces secretos:
  - *Pantalla* (TV, otra PC, celular): `/out?t=<token>`. Es Premium (función `remote`). Tiene un código QR para escanear.
  - *OBS*: `/obs?t=<token>`. Es Pro (función `streaming`). Fondo transparente o verde (croma), letras abajo y sin anuncios. En OBS: Fuentes → Navegador, 1920×1080.
  - Muestra cuántos dispositivos hay conectados, y cada enlace se puede revocar.
- **Opciones por pantalla** (engranaje en `/present` y `/out`): fondo normal, cámara, verde o transparente; letras como en la cabina o abajo; mostrar u ocultar anuncios; elegir la cámara. Se guardan solo en ese equipo (`mediahub-present-overlay`, `mediahub-out-overlay:<token>`). OBS toma las opciones de la dirección (`bg`, `lyrics`, `ann`).
- **Letras sobre cámara**: con fondo "Cámara", la salida usa `getUserMedia` (componente `CameraFeed`) y las letras van abajo sobre una franja oscura.
- `/present?ws=<espacio>` también escucha la cabina desde otro equipo con la misma cuenta, igual que `/stage`.

## Cómo viaja
- Tabla `output_links` (migración `20261218170000_output_links.sql`, aplicada en producción). El token es un uuid aleatorio.
- La cabina (`LiveProvider`) abre un canal **privado** de Realtime `out:<token>` por cada enlace activo y difunde `publicLiveState(state)`. Ese estado no incluye el mensaje al escenario, la sección, el temporizador, la rotación ni la diapositiva siguiente.
- Políticas en `realtime.messages`:
  - Con un token válido se puede escuchar y avisar presencia, también sin sesión (anon).
  - Solo los operadores del espacio pueden difundir, así nadie con el enlace puede tomar la pantalla.
  - Revocar el enlace corta el acceso.
- Cuando un dispositivo se conecta (presencia), la cabina le reenvía el estado. Además lo refresca cada 30 s, y revisa la lista de enlaces cada minuto.
- Archivos: `GET /api/out/media?t=&id=[&thumb=1]` valida el token y que el archivo sea del espacio, con la clave de servicio solo en el servidor. Después redirige a una URL firmada por 8 horas. En el cliente, `MediaResolverProvider` hace que `useMediaUrl` use esa ruta en lugar de IndexedDB.
- Sin nube (modo local), `/out` y `/obs` escuchan la cabina del mismo navegador. Sirve para probar.

## Arreglo de paso
- Cerrar una ventana (diálogo) con Esc en la cabina ya no limpia la salida. El atajo ahora mira si había un diálogo abierto al empezar la tecla.

## Pruebas
- Unitarias: `src/test/output-links.test.ts`.
- Base de datos: `supabase/tests/70_output_links.sql` (el stub ahora simula `realtime.messages`).
- e2e: `e2e/phase4-screens.spec.ts` y `e2e/phase4-camera.spec.ts` (usa la cámara falsa de Chrome).
- Lo que no se puede probar desde el contenedor: Realtime real entre dispositivos y las URLs firmadas. Hay que probarlo en suitemediahub.com.
