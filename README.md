# Mediahub

Suite web (PWA) para iglesias: letras, Biblia, servicios y presentación en segunda pantalla, con espacios de trabajo en la nube, inicio de sesión con Google, autoguardado y funcionamiento sin conexión.

- Arquitectura: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)
- Sistema de diseño: [docs/SISTEMA_DE_DISENO.md](docs/SISTEMA_DE_DISENO.md)

## Estado: Fase 1 (MVP)

| Módulo | Estado |
|---|---|
| Login con Google (Supabase Auth, PKCE, sesión disponible sin conexión) | Listo |
| Espacios de trabajo, roles (Admin, Editor, Operador, Lector), invitaciones por enlace | Listo |
| Letras: biblioteca, editor por secciones, arreglos arrastrables, importación (texto, .txt, OpenLyrics, ProPresenter 6, SongSelect .usr/.txt) | Listo |
| Biblia: RV1909, KJV, Bíblia Livre sin conexión; referencia o texto; diapositivas automáticas; comparación | Listo |
| Servicios: orden del culto con horarios y duraciones | Listo |
| Presentación: salida en segunda pantalla (Window Management API), operador con vista previa y en vivo, atajos B/L/C/Espacio/flechas/Esc, paleta Cmd/Ctrl+K | Listo |
| Autoguardado (500 ms) + IndexedDB + sincronización LWW por campo + Service Worker | Listo |
| Planes y límites (tabla `plans`, `subscriptions`, triggers en Postgres, avisos en la UI) | Estructura lista; cobro en Fase 2 |

## Correr en local

```bash
npm install
npm run dev          # http://localhost:3000
```

Sin variables de entorno la app arranca en **modo local**: todo se guarda en este navegador (plan Free). Sirve para probar sin configurar nada.

## Conectar Supabase y Google

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. Aplicar la migración: `supabase db push` (con la CLI vinculada) o pegar `supabase/migrations/20261210000000_init.sql` en el SQL Editor.
3. Google OAuth: en Google Cloud Console crear un cliente OAuth "Aplicación web" con el URI de redirección `https://<proyecto>.supabase.co/auth/v1/callback`. En Supabase → Authentication → Providers → Google, pegar Client ID y Secret.
4. Supabase → Authentication → URL Configuration: agregar `http://localhost:3000/auth/callback` y el dominio de producción `/auth/callback` en Redirect URLs.
5. Copiar `.env.example` a `.env.local` y completar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo |
| `npm run build && npm start` | Producción (el Service Worker se registra solo en producción) |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run test:e2e` | Prueba de punta a punta (Playwright, modo local). Con Chrome instalado: `CHROME_PATH=/ruta/a/chrome npm run test:e2e` |
| `npm run typecheck` | TypeScript |

## Biblias

`public/bibles/*.json` se generan con `scripts/import_bible.py` a partir de [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases). Incluidas: Reina-Valera 1909 (dominio público), King James Version (dominio público), Bíblia Livre (CC BY 3.0 BR). RVR1960, NVI y NTV requieren licencia y se servirán desde el servidor según el plan.

## Atajos del operador

| Tecla | Acción |
|---|---|
| Espacio, →, ↓, AvPág | Siguiente diapositiva (pasa al siguiente ítem al terminar) |
| ←, ↑, RePág | Anterior |
| B | Pantalla negra |
| L | Logo |
| C | Limpiar texto (deja el fondo) |
| Esc | Quitar todo |
| Cmd/Ctrl + K | Paleta de comandos (canciones, "Jn 3:16", acciones) |
| F (en la salida) | Pantalla completa |
