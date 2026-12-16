/**
 * Presets de fondos (fase 2): degradés estáticos listos para proyectar y
 * animaciones livianas para sumar ENCIMA de cualquier fondo (fondos en capas).
 */
import { galleryPreset } from "@/lib/loops/gallery";
import type { Background, BaseBackground, OverlayBlend, OverlayLayer } from "@/lib/live/types";
import { uid } from "@/lib/utils";

export interface GradientPreset {
  id: string;
  css: string;
}

/** Degradés originales con la paleta de Mediahub y tonos de adoración. */
export const GRADIENTS: GradientPreset[] = [
  { id: "violetNight", css: "radial-gradient(120% 100% at 50% 0%, #3a2a8c 0%, #15141E 55%, #0B0A10 100%)" },
  { id: "sunsetGlow", css: "linear-gradient(180deg, #1a0a1e 0%, #5a1a3e 45%, #FF7A59 100%)" },
  { id: "deepOcean", css: "linear-gradient(160deg, #03080f 0%, #0d3a8c 60%, #20c9a6 120%)" },
  { id: "goldenHour", css: "radial-gradient(90% 80% at 50% 100%, #ffb547 0%, #8a3a12 45%, #120806 100%)" },
  { id: "royal", css: "linear-gradient(135deg, #0B0A10 0%, #2a1a6b 50%, #6E4BFF 100%)" },
  { id: "rose", css: "linear-gradient(200deg, #2a0a1e 0%, #8a1a4e 55%, #FF4D8D 110%)" },
  { id: "forest", css: "radial-gradient(110% 90% at 20% 10%, #1e5a3a 0%, #0a2a1e 50%, #030805 100%)" },
  { id: "dawn", css: "linear-gradient(180deg, #0a1028 0%, #3a3a8c 50%, #ffb5a0 110%)" },
  { id: "ember", css: "radial-gradient(80% 70% at 50% 110%, #ff5a1a 0%, #5a0a06 50%, #0d0302 100%)" },
  { id: "lilacMist", css: "linear-gradient(160deg, #A996FF 0%, #6E4BFF 45%, #15141E 100%)" },
  { id: "cream", css: "linear-gradient(180deg, #F3F1EC 0%, #e2dccf 100%)" },
  { id: "aurora", css: "linear-gradient(120deg, #052a2a 0%, #0d6a5a 35%, #3a2a8c 70%, #0B0A10 100%)" },
  { id: "midnight", css: "radial-gradient(70% 60% at 50% 40%, #1E1C2A 0%, #0B0A10 70%, #000 100%)" },
  { id: "spotlight", css: "radial-gradient(45% 70% at 50% -10%, rgba(255,255,255,.35) 0%, rgba(169,150,255,.12) 40%, #0B0A10 75%)" },
  { id: "duotone", css: "linear-gradient(90deg, #6E4BFF 0%, #FF7A59 100%)" },
  { id: "stage", css: "linear-gradient(180deg, #000 0%, #15141E 70%, #2a1a40 100%)" },
];

export function gradientBackground(g: GradientPreset, name: string): BaseBackground {
  return { kind: "color", id: `grad:${g.id}`, name, color: g.css };
}

/** Animaciones para sumar encima (se fusionan con "screen": lo oscuro queda transparente). */
export const OVERLAY_IDS = ["dust", "bokehSoft", "embers", "rays", "snow", "stars", "flares", "rings"] as const;
export type OverlayId = (typeof OVERLAY_IDS)[number];

export function overlayLayer(id: OverlayId, name: string, blend: OverlayBlend = "screen", opacity = 0.85): OverlayLayer {
  return { id: `${id}-${uid().slice(0, 6)}`, name, loop: galleryPreset(`ov-${id}`).config, blend, opacity };
}

/** Fondo base de un fondo cualquiera (si ya tiene capas, su base). */
export function baseOf(bg: Background | null): BaseBackground | null {
  if (!bg) return null;
  return bg.kind === "layers" ? bg.base : bg;
}

/** Suma una animación encima del fondo actual (máximo 3 capas). */
export function addOverlay(bg: Background | null, layer: OverlayLayer, fallbackBase: BaseBackground): Background {
  const base = baseOf(bg) ?? fallbackBase;
  const overlays = bg?.kind === "layers" ? bg.overlays : [];
  const next = [...overlays, layer].slice(-3);
  return { kind: "layers", id: `layers:${base.id}:${next.map((o) => o.id).join("+")}`, name: base.name, base, overlays: next };
}

export function updateOverlays(bg: Background, overlays: OverlayLayer[]): Background {
  const base = baseOf(bg)!;
  if (overlays.length === 0) return base;
  // El id cambia solo si cambian las capas (no la opacidad), así no se reinicia la transición del fondo.
  return { kind: "layers", id: `layers:${base.id}:${overlays.map((o) => o.id).join("+")}`, name: base.name, base, overlays };
}
