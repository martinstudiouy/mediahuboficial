# Pagos con Mercado Pago (suscripciones)

Cobro de Premium y Pro con suscripciones de Mercado Pago (`/preapproval`), en pesos uruguayos (decisión de Martin, 2026-12-11).

| Plan | Mensual | Anual |
| --- | --- | --- |
| Premium | $ 320 | $ 3.200 |
| Pro | $ 800 | $ 8.000 |

Precios en `src/lib/billing/prices.ts`. `MERCADOPAGO_CURRENCY=USD` cambia a USD 8/80 y 20/200 si la cuenta lo permite.

## Flujo
1. Ajustes → Suscripción (solo administradores, solo en modo nube) → "Pasar a Premium/Pro".
2. `POST /api/billing/mercadopago/checkout` verifica el token de Supabase y que el usuario sea admin del espacio. Después crea la preapproval con `external_reference = "<espacio>|<plan>|<month|year>"` y devuelve `init_point`.
3. La persona paga en Mercado Pago y vuelve a `/app/ajustes?pago=mercadopago`. La página refresca el plan a los 3, 10 y 25 s.
4. `POST /api/billing/mercadopago/webhook`:
   - Valida `x-signature` con HMAC-SHA256 sobre `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`.
   - Vuelve a pedir la preapproval a la API.
   - Actualiza `subscriptions`: `authorized` pasa a `active` con el plan; `paused` pasa a `past_due`; `cancelled` pasa a `free`/`canceled`.
5. `POST /api/billing/mercadopago/cancel` cancela la preapproval y deja el espacio en Free.

## Variables (solo servidor, Netlify, contexto Production)
- `MERCADOPAGO_ACCESS_TOKEN`: Access Token de producción (`APP_USR-…`).
- `MERCADOPAGO_WEBHOOK_SECRET`: la clave secreta de Webhooks de la app.
- `SUPABASE_SERVICE_ROLE_KEY`: la secret key de Supabase, para escribir `subscriptions` desde el webhook.
- Opcionales: `MERCADOPAGO_CURRENCY` (UYU) y `NEXT_PUBLIC_SITE_URL` (URL de vuelta).

Sin las tres primeras, las rutas responden 503 y la app muestra "Los pagos todavía no están activados".

Webhook en el panel de Mercado Pago: `https://mediahub-iglesias.netlify.app/api/billing/mercadopago/webhook`, eventos **Pagos** y **Planes y suscripciones**.

Estado 2026-12-11: las tres variables secretas están cargadas en Netlify (Production, branch deploys y previews).
