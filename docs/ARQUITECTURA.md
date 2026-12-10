# Mediahub · Arquitectura

> Suite web (PWA) para iglesias: letras, Biblia, anuncios, fondos, planificación y presentación en vivo, con espacios de trabajo en la nube, inicio de sesión con Google, autoguardado y funcionamiento sin conexión durante el culto.

## 1. Principios

1. **Local primero.** Toda lectura y escritura de la interfaz va contra IndexedDB (Dexie). La nube es una réplica que se sincroniza en segundo plano. El culto nunca depende de internet.
2. **El servidor es la autoridad de permisos y límites.** Row Level Security (RLS) por espacio de trabajo y triggers de Postgres que controlan los límites del plan. La UI sólo anticipa los mensajes.
3. **Claves secretas nunca en el cliente.** Todo lo que use claves (Claude, Stripe, Mercado Pago, Whisper) pasa por Route Handlers de Next.js.
4. **Una ventana de salida tonta.** La salida del proyector sólo renderiza el estado en vivo que recibe; toda la lógica vive en el operador.

## 2. Diagrama de módulos

```mermaid
flowchart LR
  subgraph Cliente["Navegador (PWA)"]
    UI["UI Next.js App Router<br/>Operador · Letras · Biblia · Servicios · Ajustes"]
    Stores["Hooks de dominio<br/>(useSongs, useServices, useLive)"]
    Dexie[("IndexedDB<br/>Dexie")]
    Sync["Motor de sincronización<br/>LWW por campo + outbox"]
    Live["Bus en vivo<br/>BroadcastChannel"]
    Out["Ventana de salida<br/>/present"]
    SW["Service Worker<br/>shell + Biblias + medios"]
  end
  subgraph Servidor["Next.js (servidor)"]
    API["Route Handlers<br/>/api/ai/* · /api/billing/* (fase 2-3)"]
  end
  subgraph Supabase
    Auth["Auth (Google OAuth)"]
    PG[("Postgres + RLS<br/>sync_upsert()")]
    RT["Realtime"]
    ST["Storage (medios)"]
  end
  Claude["API de Claude"]
  Stripe["Stripe / Mercado Pago"]

  UI --> Stores --> Dexie
  Stores --> Sync
  Sync <--> PG
  RT -. aviso de cambios .-> Sync
  UI --> Live --> Out
  UI --> Auth
  SW -. cachea .-> UI
  UI --> API --> Claude
  API --> Stripe
  Stripe -. webhooks .-> API --> PG
```

| Módulo | Fase | Responsabilidad |
|---|---|---|
| Auth y espacios | 1 | Google OAuth, espacios, miembros, roles, invitaciones por enlace |
| Letras | 1 | Biblioteca, editor por secciones, arreglos, importación (texto, .txt, OpenLyrics, ProPresenter 6, SongSelect .usr/.txt) |
| Biblia | 1 | Versiones offline, referencia o texto, diapositivas automáticas, comparación |
| Servicios (playlist) | 1 | Orden del culto con tiempos, ítems de canción, pasaje, título o nota |
| Presentación | 1 | Salida en segunda pantalla, operador con actual/siguiente, negro/logo/limpiar |
| Planes y límites | 1 (estructura) · 2 (cobro) | Tabla `subscriptions`, límites en triggers, Stripe y Mercado Pago |
| Anuncios, loops, escenario, control remoto | 2 | |
| IA, creador de loops, eventos y equipos, salida OBS | 3 | |

## 3. Esquema de base de datos

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1"
  workspaces ||--o{ workspace_members : tiene
  profiles ||--o{ workspace_members : participa
  workspaces ||--o{ invitations : emite
  workspaces ||--|| subscriptions : "plan"
  workspaces ||--o{ songs : contiene
  workspaces ||--o{ services : contiene
  workspaces ||--o{ ai_usage : consume
  plans ||--o{ subscriptions : define
```

| Tabla | Columnas clave | Notas |
|---|---|---|
| `profiles` | id (= auth.users.id), full_name, avatar_url, locale | Se crea por trigger al registrarse |
| `workspaces` | id, name, slug, owner_id, settings jsonb | Al crearse: miembro Admin + suscripción en prueba Pro 14 días |
| `workspace_members` | workspace_id, user_id, role | `role`: admin, editor, operator, viewer |
| `invitations` | id, workspace_id, email, role, token, expires_at, accepted_at | Aceptación por RPC `accept_invitation(token)` |
| `plans` | id (free, premium, pro), límites | Fuente única de límites en el servidor |
| `subscriptions` | workspace_id (único), plan_id, status, trial_ends_at, current_period_start/end, provider, provider_customer_id, provider_subscription_id, ai_requests_used, ai_period_start | Plan efectivo con `workspace_plan(ws)` |
| `songs` | id, workspace_id, title, author, key, bpm, ccli, tags[], sections jsonb, arrangements jsonb, notes | Campos de sincronización (abajo) |
| `services` | id, workspace_id, title, starts_at, items jsonb, notes | `items` es la playlist ordenada |
| `ai_usage` | id, workspace_id, user_id, feature, tokens_in, tokens_out | Fase 3 |

**Columnas de sincronización** en `songs` y `services`: `field_versions jsonb` (marca de tiempo por campo), `deleted_at` (borrado lógico), `updated_by`, `server_updated_at` (cursor de descarga, lo pone un trigger con `clock_timestamp()`).

**Seguridad:** funciones `is_member(ws)` y `has_role(ws, roles[])` (security definer, `search_path` fijo). Lectores leen; Operadores leen y editan servicios; Editores y Admins editan todo; sólo Admins gestionan miembros, invitaciones y el espacio.

**Límites:** trigger `enforce_song_limit` antes de insertar en `songs` compara contra `plans.max_songs` y lanza `PLAN_LIMIT:songs`. Igual para miembros (`PLAN_LIMIT:members`) y espacios por usuario (`PLAN_LIMIT:workspaces`). El cliente traduce esos códigos al aviso amable de "mejorar plan".

**Decisión:** los ítems de la playlist y las secciones de una canción viven en `jsonb` y no en tablas hijas. Así cada documento se sincroniza como una unidad con fusión por campo, que es lo que el operador edita. Si en el futuro dos personas editan la misma canción a la vez, ese campo pasa a Yjs sin cambiar el resto.

## 4. Estructura de carpetas

```
mediahub/
├─ docs/                       Arquitectura y sistema de diseño
├─ public/
│  ├─ bibles/                  Versiones de dominio público (JSON compacto)
│  ├─ icons/                   Íconos PWA
│  └─ sw.js                    Service Worker
├─ scripts/import_bible.py     Conversor de Biblias
├─ supabase/migrations/        Esquema, RLS, triggers, RPC
├─ src/
│  ├─ app/
│  │  ├─ page.tsx              Portada
│  │  ├─ login/                Inicio de sesión con Google
│  │  ├─ auth/callback/        Retorno de OAuth
│  │  ├─ invite/               Aceptar invitación
│  │  ├─ present/              Ventana de salida (proyector)
│  │  ├─ app/                  Área autenticada
│  │  │  ├─ page.tsx           Operador (presentar)
│  │  │  ├─ letras/            Biblioteca y editor de canciones
│  │  │  ├─ biblia/            Biblia y comparación
│  │  │  ├─ servicios/         Planificador de servicios
│  │  │  └─ ajustes/           Espacio, miembros, plan
│  │  └─ manifest.ts
│  ├─ components/
│  │  ├─ ui/                   Primitivas estilo shadcn
│  │  ├─ app-shell/            Navegación, estado de guardado, paleta de comandos
│  │  ├─ presenter/            Vista del operador y render de diapositivas
│  │  ├─ songs/ bible/ services/
│  ├─ lib/
│  │  ├─ db/                   Dexie: esquema y repositorios
│  │  ├─ sync/                 Motor de sincronización y fusión LWW
│  │  ├─ supabase/             Cliente
│  │  ├─ bible/                Libros, parser de referencias, carga y búsqueda
│  │  ├─ songs/                Parsers de importación y armado de diapositivas
│  │  ├─ live/                 Estado en vivo y BroadcastChannel
│  │  ├─ plans.ts              Planes y límites (espejo del servidor)
│  │  └─ i18n/                 es, en, pt
│  └─ test/                    Pruebas Vitest
└─ e2e/                        Pruebas Playwright
```

## 5. Flujo de sincronización sin conexión

```mermaid
sequenceDiagram
  participant UI
  participant Dexie as IndexedDB
  participant Sync as Motor de sync
  participant PG as Supabase (sync_upsert)
  UI->>UI: el usuario escribe
  UI->>Dexie: debounce 500 ms: guarda campos + field_versions[campo]=ahora, _dirty=1
  UI-->>UI: indicador "Guardado" o "Sin conexión, guardado en este equipo"
  Note over Sync: dispara al guardar, al volver la conexión, cada 30 s y por Realtime
  Sync->>Dexie: lee registros _dirty
  Sync->>PG: sync_upsert(tabla, fila) por registro
  PG->>PG: por cada campo, gana la marca de tiempo mayor (LWW por campo)
  PG-->>Sync: fila fusionada
  Sync->>Dexie: guarda la fila fusionada y limpia _dirty si nadie editó mientras tanto
  Sync->>PG: descarga filas con server_updated_at > cursor (con 5 s de solapamiento)
  PG-->>Sync: cambios de otros equipos
  Sync->>Dexie: fusiona por campo con lo local pendiente
```

Detalles:

- **Reloj:** las marcas por campo usan `Date.now()` del cliente. Para tolerar relojes desfasados, el servidor rechaza marcas a más de 5 minutos en el futuro y las recorta a `now()`.
- **Borrado:** lógico con `deleted_at`, que también es un campo con versión, así un borrado offline gana o pierde como cualquier edición.
- **Errores de límite:** si al sincronizar el servidor responde `PLAN_LIMIT:*`, el registro queda local con `_syncError` y la UI muestra el aviso de mejorar plan en ese punto.
- **Medios y Biblias:** el Service Worker guarda el shell de la app, los paquetes JS/CSS y las Biblias usadas. En la Fase 2 se suma la precarga de los medios del servicio del día desde Supabase Storage.
- **Tiempo real entre ventanas:** el operador publica el estado en vivo en un `BroadcastChannel` y en `localStorage` (por si la salida se recarga). El control remoto desde el celular (Fase 2) usará un canal de Supabase Realtime con el mismo mensaje.

## 6. Decisiones relevantes

- **Supabase Auth con sesión en el cliente** (no cookies de servidor): la app debe abrir y funcionar sin red, y la sesión local lo permite. Las rutas de servidor que lo necesiten (IA, cobros) validan el JWT del encabezado `Authorization`.
- **Service Worker propio en vez de Workbox/Serwist:** Next.js 16 compila con Turbopack y los plugins de Workbox dependen de webpack. Un SW de 150 líneas con las mismas estrategias (red primero para páginas, caché primero para estáticos) evita esa dependencia.
- **Biblias:** se incluyen Reina-Valera 1909 (dominio público), King James (dominio público) y Bíblia Livre (CC BY). RVR1960, NVI y NTV tienen derechos de autor: requieren licencia de Sociedades Bíblicas Unidas, Biblica y Tyndale, o un proveedor con licencia (API.Bible). Se servirán por un Route Handler autenticado según el plan.
- **Modo local sin cuenta:** si no hay variables de Supabase, la app funciona completa en este equipo. Sirve para probar y para iglesias sin internet.
