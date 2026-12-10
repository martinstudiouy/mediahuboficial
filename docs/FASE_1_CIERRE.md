# Fase 1 · Cierre

## Qué quedó hecho

- Login con Google (Supabase Auth, PKCE) con sesión que abre sin conexión, y modo local sin cuenta.
- Espacios de trabajo con roles Admin, Editor, Operador y Lector; invitaciones por enlace; prueba Pro de 14 días automática.
- Letras: biblioteca con búsqueda, editor por secciones, arreglos arrastrables, vista de diapositivas en vivo, importación desde texto pegado, .txt, OpenLyrics, ProPresenter 6 y SongSelect (.usr y .txt).
- Biblia: RV1909, KJV y Bíblia Livre sin conexión; búsqueda por referencia ("Jn 3:16-18", "Gn 1:31-2:3") o por texto; diapositivas automáticas; comparación lado a lado.
- Servicios: orden del culto arrastrable con duración y hora estimada de cada ítem.
- Presentación: salida en segunda pantalla (Window Management API), vista previa y en vivo, Negro/Logo/Limpiar, atajos de teclado, paleta Cmd/Ctrl+K, marca de agua en Free.
- Autoguardado a 500 ms en IndexedDB, sincronización LWW por campo con Supabase, Realtime, Service Worker con caché del shell y de las Biblias.
- Planes y límites aplicados en Postgres (canciones, miembros, espacios) con avisos en el punto exacto.

**Pruebas:** 46 unitarias (Vitest), 2 de punta a punta (Playwright: flujo del culto y modo sin conexión), y la migración probada en Postgres 16 (fusión, RLS, límites, invitaciones).

## Lo que falta

| Pendiente | Dónde va |
|---|---|
| Envío del email de invitación (hoy se copia el enlace) | Fase 2, con Resend o SMTP de Supabase |
| Importar ProPresenter 7 (.pro binario, protobuf) | Fase 2 |
| Importar directo desde la API de SongSelect (requiere acuerdo con CCLI) | Fase 2/3 |
| RVR1960, NVI y NTV | Requiere licencia (Sociedades Bíblicas Unidas, Biblica, Tyndale) o un proveedor como API.Bible |
| Edición colaborativa simultánea de la misma letra (hoy gana el último por campo) | Yjs en el campo `sections` si se necesita |
| Temas de diapositiva editables y fondos (loops) | Fase 2 |
| Papelera para restaurar canciones borradas (el borrado ya es lógico) | Fase 2 |
| Página de precios, Stripe y Mercado Pago | Fase 2 |

## Riesgos

1. **Derechos de las Biblias:** RVR1960 y NVI son las más pedidas en Latinoamérica y no se pueden distribuir sin licencia. Hay que iniciar el trámite o contratar API.Bible pronto.
2. **Window Management API:** solo en Chrome y Edge. En Safari o Firefox la salida abre como ventana y el operador la arrastra al proyector.
3. **Relojes desfasados:** la fusión por campo usa la hora del equipo. El servidor recorta marcas del futuro, pero un equipo atrasado puede perder una edición concurrente.
4. **Primera carga sin internet:** el Service Worker guarda lo que ya se abrió. Conviene abrir la app con conexión antes del culto (en Fase 2 se suma la precarga del servicio del día).
5. **Biblias de 4 MB cada una:** se descargan una vez. Para conexiones lentas conviene servirlas comprimidas (Brotli reduce a ~1,2 MB) o por libro.

## Siguiente paso

Fase 2: Stripe (Checkout, Customer Portal, webhooks a `subscriptions`) y Mercado Pago, página de precios, anuncios, loops y fondos con Supabase Storage y caché del día, vista de escenario para músicos y control remoto desde el celular por Supabase Realtime.
