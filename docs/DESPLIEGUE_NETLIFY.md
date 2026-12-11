# Despliegue en Netlify

Desde 2026-12-11 Mediahub se publica en Netlify (antes, Vercel).

- Proyecto: `mediahub-iglesias` (equipo martintechera43), https://mediahub-iglesias.netlify.app
- Despliegue continuo desde GitHub `martinstudiouy/mediahuboficial`, rama `main`: cada push publica solo.
- Configuración en `netlify.toml`. Next.js corre con el adaptador OpenNext (`@netlify/plugin-nextjs`, que Netlify instala y actualiza solo); las rutas `/api/*` quedan como funciones.
- Variables de entorno (Netlify → Project configuration → Environment variables):
  - Públicas: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key), `NEXT_PUBLIC_SITE_URL`.
  - Secretas, solo servidor: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`.
  - Cualquier cambio de variable necesita una nueva publicación (Deploys → Trigger deploy).
- Supabase Auth: Site URL `https://mediahub-iglesias.netlify.app` y Redirect URL `https://mediahub-iglesias.netlify.app/**`.
