# Mediahub · Sistema de diseño
> **Vigente desde el 2026-12-10: identidad compartida con Creatorloops.** Fondo noche violeta #0B0A10, superficies #15141E/#1E1C2A, texto crema #F3F1EC, acento violeta #6E4BFF (hover #8063FF), violeta claro #A996FF, naranja #FF7A59 (al aire y avisos) y la píldora degradé #6E4BFF → #A35BFF → #FF7A59 (variante `brand` de Button).
> Tipografías: Open Sauce One (interfaz) y Raleway (palabra de marca y etiquetas espaciadas). Logo: los dos anillos de Creatorloops con la palabra MEDIA**HUB** (componentes `LogoMark` y `WordmarkText` en `src/components/brand.tsx`). Botones en píldora y esquinas de 8 a 16 px. Lo que sigue más abajo describe la versión anterior ("Escritorio moderno") y queda como referencia de estructura.


> **Dirección vigente: "Escritorio moderno"** (10/12/2026, pedido de Martin: "algo moderno similar a ProPresenter"). Toma el patrón de las apps de proyección de escritorio sin copiar marca ni recursos. La dirección "Sala de control" queda abajo como referencia.

## Escritorio moderno

| Token | Oscuro (predeterminado) | Claro | Uso |
|---|---|---|---|
| `--bg` | `#1c1c1e` | `#ececec` | Área de trabajo |
| `--surface` / `--surface-2` | `#252527` / `#323235` | `#f6f6f6` / `#e2e2e2` | Paneles, botones secundarios |
| `--border` | `#3a3a3d` | `#d1d1d1` | Divisiones suaves |
| `--fg` / `--muted` | `#f2f2f7` / `#98989f` | `#1d1d1f` / `#6e6e73` | Texto |
| `--accent` | `#0a84ff` | `#007aff` | Acción principal, selección en listas, siguiente (PVW) |
| `--select` | `#ff9f0a` | `#ff9500` | Diapositiva al aire: borde naranja y etiqueta `AIRE` |
| `--live` | `#ff453a` | `#ff3b30` | Punto de tally, borrar, negro |

- **Colores de sección** (único acento vivo en la grilla): Verso `#0a84ff`, Precoro `#5e5ce6`, Coro `#ff375f`, Puente `#bf5af2`, Intro `#30d158`, Final `#64d2ff`, Tag `#ffd60a`, Biblia `#ac8e68`.
- **Tipografía:** Inter variable (con la fuente del sistema como respaldo), titulares en negrita con tracking negativo, sin mayúsculas forzadas. Etiquetas de panel en mayúsculas pequeñas de 11 px. Monoespaciada del sistema solo para reloj y temporizador.
- **Forma:** esquinas de 6 a 14 px, paneles lisos sin grilla, sombras suaves bajo miniaturas y vista de salida. Barra superior con íconos de línea y etiqueta debajo.
- **Marca:** monitor redondeado con la señal en azul.

---

## Dirección "Sala de control" (anterior)


Operar un culto es operar una transmisión: la interfaz toma el lenguaje de un switcher de video y una mesa de sonido, no el de una app genérica.

| Token | Oscuro (predeterminado) | Claro | Uso |
|---|---|---|---|
| `--bg` | `#0a0b0a` | `#eef0ec` | Fondo con grilla técnica de 24 px |
| `--surface` / `--surface-2` | `#101211` / `#171a18` | `#f8f9f6` / `#e4e7e1` | Paneles y encabezados de panel |
| `--border` | `#252a26` | `#c9cec6` | Líneas de 1 px |
| `--fg` / `--muted` | `#e9ede6` / `#8a9389` | `#0d0f0d` / `#5a6259` | Texto |
| `--accent` | `#c6f432` (verde lima de señal) | `#3f6b00` | Acción principal, PVW, pestaña activa |
| `--live` | `#ff3b30` | `#d92d20` | Solo PGM / AIRE (luz de tally) |

- **Tipografía:** Archivo variable (ancho 68 % en mayúsculas para titulares `.font-display`) y JetBrains Mono para tiempos, códigos y rótulos `.label-tech`. Sin Inter ni Geist.
- **Forma:** esquinas casi rectas (1 a 3 px), sin glassmorphism ni degradados; botones con borde inferior de 2 px como teclas físicas.
- **Señales:** cuadrado lima = vista previa (PVW); cuadrado rojo parpadeante = programa al aire (PGM). Ítems al aire llevan la etiqueta `AIRE`.
- **Marca:** un monitor (marco) con la señal en el aire (bloque lima).
- **Detalles de cabina:** reloj de pared en código de tiempo, pestañas numeradas 01–05, avisos con borde lateral.

---

## Dirección anterior (referencia)

Dirección: **cabina de control nocturna**. Superficies casi negras con un tinte cálido, acento ámbar que marca sólo lo que está "en vivo" o es la acción principal, y tipografía Geist con números tabulares para tiempos. Sobria para no competir con lo proyectado, y legible a dos metros con poca luz.

## Paleta (tokens en `src/app/globals.css`)

| Token | Oscuro (predeterminado) | Claro | Uso |
|---|---|---|---|
| `--bg` | `#0b0a09` | `#faf8f5` | Fondo de la app |
| `--surface` | `#141210` | `#ffffff` | Paneles |
| `--surface-2` | `#1c1915` | `#f3efe9` | Tarjetas, campos |
| `--border` | `#2a2620` | `#e4ddd2` | Bordes de 1 px |
| `--fg` | `#f3efe8` | `#1a1612` | Texto principal (contraste 16:1) |
| `--muted` | `#a39a8c` | `#6b6155` | Texto secundario (≥ 4.5:1 sobre `--surface`) |
| `--accent` | `#f5b84a` | `#b7791f` | Acción principal, foco, selección |
| `--accent-fg` | `#1a1205` | `#ffffff` | Texto sobre acento |
| `--live` | `#ef4444` | `#dc2626` | Sólo el indicador EN VIVO |
| `--ok` | `#34d399` | `#059669` | Guardado, sincronizado |
| `--warn` | `#fbbf24` | `#b45309` | Sin conexión |

Regla: el ámbar aparece como máximo en un elemento por zona. El rojo sólo significa "esto está al aire".

## Tipografía

- **Geist Sans** para la interfaz, **Geist Mono** para tiempos, tonos y BPM (números tabulares).
- Escala: 12 (meta), 13 (UI densa), 14 (base), 16 (títulos de panel), 20 (títulos de página), 32+ (portada).
- Diapositivas: Geist 600, tamaño autoajustado con `clamp`, interlineado 1.2, sombra suave para legibilidad sobre video.

## Superficies y movimiento

- Radio 10 px en paneles, 8 px en controles. Glass sutil sólo en barras flotantes: `bg-surface/70 backdrop-blur-md`.
- Framer Motion: entradas de 150 a 200 ms con `ease-out`, fundido de 250 ms entre diapositivas en la salida. Se respeta `prefers-reduced-motion`.

## Componentes clave

| Componente | Descripción |
|---|---|
| `Button` | Variantes `primary` (ámbar), `secondary`, `ghost`, `danger`; tamaños `sm`, `md`, `icon`. Foco visible de 2 px ámbar |
| `SaveStatus` | Píldora con punto de color: Guardado, Guardando, Sincronizando, Sin conexión, guardado en este equipo |
| `SlideThumb` | Miniatura 16:9 que renderiza la diapositiva real; borde ámbar si está en vista previa, rojo si está en vivo |
| `SlideRenderer` | El mismo componente para miniatura, vista previa y salida: garantiza que lo que se ve es lo que se proyecta |
| `CommandPalette` | Cmd/Ctrl+K: buscar canciones, versículos ("Jn 3:16"), acciones |
| `UpgradeNotice` | Aviso amable en el punto exacto donde se alcanza un límite del plan |
| `KeyHint` | Atajo visible junto a cada acción (`B`, `L`, `C`, `Espacio`) |

## Wireframe de la pantalla del operador

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ ◆ Mediahub  Presentar · Letras · Biblia · Servicios · Ajustes   ● Guardado   ⌘K  [Salida ▸] │
├───────────────────┬───────────────────────────────────┬──────────────────────────────┤
│ BIBLIOTECA        │ SERVICIO: Domingo 10:00 ▾          │ VISTA PREVIA                │
│ [Letras|Biblia]   │ 1 ♪ Grande es tu fidelidad   4:30  │ ┌──────────────────────────┐ │
│ 🔍 buscar…        │ 2 ♪ Cuán grande es Él        5:00  │ │  (diapositiva siguiente) │ │
│ ♪ Al que está…    │ 3 📖 Juan 3:16-18            2:00  │ └──────────────────────────┘ │
│ ♪ Cuán grande…  + │ 4 T  Bienvenida              3:00  │ EN VIVO ●                   │
│ ♪ Digno es el… +  │                                   │ ┌──────────────────────────┐ │
│                   │ DIAPOSITIVAS de "Cuán grande…"     │ │  (lo que se proyecta)    │ │
│                   │ ┌────┐┌────┐┌────┐┌────┐          │ └──────────────────────────┘ │
│                   │ │V1  ││V1b ││Coro││Coro│          │ [Negro B] [Logo L] [Limpiar C] │
│                   │ └────┘└────┘└────┘└────┘          │ ◀ Anterior   Siguiente ▶     │
└───────────────────┴───────────────────────────────────┴──────────────────────────────┘
```

- Izquierda: biblioteca con pestañas Letras y Biblia. Doble clic o `+` agrega al servicio.
- Centro: playlist del servicio arrastrable con duración y hora estimada; debajo, la grilla de diapositivas del ítem seleccionado. Clic en una diapositiva la manda al aire.
- Derecha: siguiente diapositiva (vista previa) y la que está al aire, con los controles de emergencia siempre visibles.
- Atajos: `Espacio`/`→` siguiente, `←` anterior, `B` negro, `L` logo, `C` limpiar texto, `Esc` quitar todo, `Ctrl/Cmd+K` paleta.

## Accesibilidad

Contraste AA verificado en ambos temas, foco visible en todo, navegación completa por teclado, `aria-live` en el estado de guardado y en la diapositiva en vivo, objetivos táctiles de 40 px en la vista de celular.
