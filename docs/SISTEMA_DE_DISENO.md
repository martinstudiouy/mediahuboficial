# Mediahub · Sistema de diseño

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
