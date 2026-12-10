/**
 * Loops cinematográficos (Mediahub 2.0, fase 4). Un loop cinematográfico es un
 * `LoopConfig` con el campo opcional `cine`: hasta 4 capas de estilos WebGL2,
 * un acabado (grano, viñeta, aberración, desenfoque, curva y look) y una cámara
 * virtual. Todo depende de la fase 0→1 a través de funciones periódicas (ruido
 * 4D sobre un círculo y movimientos con ciclos enteros), así el último cuadro
 * coincide con el primero y el loop no tiene corte.
 *
 * Los loops viejos no traen `cine` y se siguen dibujando con Canvas 2D.
 */

import type { LoopConfig, LoopPreset } from "./presets";

export const CINE_STYLES = ["rays", "flares", "bokeh", "particles", "smoke", "nebula", "clouds", "ink", "mesh", "water", "embers", "shapes"] as const;
export type CineStyle = (typeof CINE_STYLES)[number];

export const BLEND_MODES = ["normal", "add", "screen", "multiply", "overlay", "soft-light"] as const;
export type BlendMode = (typeof BLEND_MODES)[number];

export const LAYER_MASKS = ["none", "top", "bottom", "left", "right", "center", "edges"] as const;
export type LayerMask = (typeof LAYER_MASKS)[number];

/** Looks de color (LUT procedurales). */
export const LOOKS = ["none", "warm", "cool", "teal-orange", "faded", "golden", "mono", "film"] as const;
export type Look = (typeof LOOKS)[number];

export const MAX_LAYERS = 4;
export const MIN_PERIOD = 4;
export const MAX_PERIOD = 60;

export interface CineLayer {
  id: string;
  style: CineStyle;
  colors: [string, string, string];
  /** Valores de los controles del estilo, por clave (ver STYLE_PARAMS). */
  params: Record<string, number>;
  blend: BlendMode;
  opacity: number;
  mask: LayerMask;
  seed: number;
  visible: boolean;
}

export interface CineFinish {
  grain: number;
  vignette: number;
  chroma: number;
  blur: number;
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  look: Look;
  lookAmount: number;
}

export interface CineCamera {
  /** Paneo lento, 0–1. */
  pan: number;
  /** Zoom que "respira", 0–1. */
  zoom: number;
  /** Inclinación suave, 0–1. */
  tilt: number;
}

export interface CineConfig {
  version: 1;
  /** Velocidad general, 0.25–3. Cambia cuánto avanza el ruido por ciclo, nunca la duración. */
  speed: number;
  layers: CineLayer[];
  finish: CineFinish;
  camera: CineCamera;
}

export interface ParamSpec {
  key: string;
  min: number;
  max: number;
  step: number;
  def: number;
  /** Para controles discretos: claves i18n `cine.opt.<valor>`. */
  options?: readonly string[];
}

const p = (key: string, min: number, max: number, step: number, def: number, options?: readonly string[]): ParamSpec => ({ key, min, max, step, def, options });

/** Controles de cada estilo (4 a 8). El orden define el índice en el shader. */
export const STYLE_PARAMS: Record<CineStyle, ParamSpec[]> = {
  rays: [p("originX", -0.5, 1.5, 0.01, 0.5), p("originY", -0.3, 1.5, 0.01, 1.15), p("count", 4, 40, 1, 14), p("spread", 0, 1, 0.01, 0.55), p("intensity", 0, 2, 0.01, 1), p("haze", 0, 1, 0.01, 0.4), p("sway", 0, 1, 0.01, 0.4)],
  flares: [p("posX", 0, 1, 0.01, 0.72), p("posY", 0, 1, 0.01, 0.7), p("flare", 0, 1.5, 0.01, 0.8), p("streak", 0, 1, 0.01, 0.5), p("leaks", 0, 1.5, 0.01, 0.9), p("leakSize", 0.2, 1.5, 0.01, 0.8), p("drift", 0, 1, 0.01, 0.5)],
  bokeh: [p("count", 5, 80, 1, 30), p("size", 0.02, 0.2, 0.005, 0.08), p("depth", 0, 1, 0.01, 0.6), p("drift", 0, 1, 0.01, 0.5), p("brightness", 0.2, 2, 0.01, 1), p("edge", 0, 1, 0.01, 0.3), p("twinkle", 0, 1, 0.01, 0.4)],
  particles: [p("density", 0.2, 2, 0.01, 1), p("size", 0.3, 4, 0.05, 1.4), p("depth", 0.2, 1, 0.01, 0.7), p("direction", 0, 3, 1, 0, ["toward", "up", "down", "side"]), p("twinkle", 0, 1, 0.01, 0.5), p("glow", 0, 2, 0.01, 1)],
  smoke: [p("scale", 0.5, 4, 0.01, 1.6), p("density", 0, 1.5, 0.01, 0.8), p("turbulence", 0, 1, 0.01, 0.5), p("height", 0, 1, 0.01, 0), p("contrast", 0.5, 2, 0.01, 1), p("flow", 0, 1, 0.01, 0.4)],
  nebula: [p("scale", 0.5, 3, 0.01, 1.2), p("stars", 0, 1, 0.01, 0.6), p("twinkle", 0, 1, 0.01, 0.5), p("intensity", 0, 2, 0.01, 1), p("swirl", 0, 1, 0.01, 0.4), p("dust", 0, 1, 0.01, 0.5)],
  clouds: [p("sun", 0, 1, 0.01, 0.35), p("cover", 0, 1, 0.01, 0.55), p("scale", 0.5, 3, 0.01, 1.4), p("glow", 0, 2, 0.01, 1), p("horizon", 0, 1, 0.01, 0.4), p("drift", 0, 1, 0.01, 0.4)],
  ink: [p("warp", 0, 2, 0.01, 1), p("scale", 0.5, 4, 0.01, 1.5), p("sharpness", 0, 1, 0.01, 0.5), p("flow", 0, 1, 0.01, 0.5), p("contrast", 0.5, 2, 0.01, 1.1)],
  mesh: [p("points", 3, 6, 1, 4), p("softness", 0.2, 1, 0.01, 0.6), p("swirl", 0, 1, 0.01, 0.5), p("scale", 0.5, 2, 0.01, 1), p("motion", 0, 1, 0.01, 0.5)],
  water: [p("scale", 0.5, 4, 0.01, 1.5), p("caustics", 0, 2, 0.01, 1), p("ripple", 0, 1, 0.01, 0.5), p("depth", 0, 1, 0.01, 0.5), p("shafts", 0, 1, 0.01, 0.4)],
  embers: [p("density", 0.2, 2, 0.01, 1), p("size", 0.3, 4, 0.05, 1.6), p("rise", 0, 1, 0.01, 0.5), p("wobble", 0, 1, 0.01, 0.5), p("glow", 0, 2, 0.01, 1), p("heat", 0, 1, 0.01, 0.5)],
  shapes: [
    p("shape", 0, 4, 1, 0, ["circles", "lines", "crosses", "polygons", "rings"]),
    p("motion", 0, 3, 1, 0, ["orbit", "pulse", "rotate", "drift"]),
    p("count", 1, 40, 1, 12),
    p("size", 0.02, 0.5, 0.005, 0.1),
    p("stroke", 0, 1, 0.01, 0.15),
    p("spread", 0, 1, 0.01, 0.6),
    p("sides", 3, 8, 1, 6),
    p("glow", 0, 1, 0.01, 0.3),
  ],
};

/** Estilo 2D más parecido, para equipos sin WebGL2 y para la etiqueta del loop. */
export const FALLBACK_PRESET: Record<CineStyle, LoopPreset> = {
  rays: "rays",
  flares: "gradient",
  bokeh: "bokeh",
  particles: "particles",
  smoke: "aurora",
  nebula: "aurora",
  clouds: "horizon",
  ink: "aurora",
  mesh: "gradient",
  water: "waves",
  embers: "particles",
  shapes: "particles",
};

export const DEFAULT_FINISH: CineFinish = {
  grain: 0.15,
  vignette: 0.35,
  chroma: 0,
  blur: 0,
  exposure: 0,
  contrast: 1,
  saturation: 1,
  temperature: 0,
  look: "none",
  lookAmount: 1,
};

export const DEFAULT_CAMERA: CineCamera = { pan: 0, zoom: 0.25, tilt: 0 };

export function defaultParams(style: CineStyle): Record<string, number> {
  return Object.fromEntries(STYLE_PARAMS[style].map((s) => [s.key, s.def]));
}

let layerCounter = 0;
export function newLayerId(): string {
  layerCounter += 1;
  return `l${Date.now().toString(36)}${layerCounter}`;
}

export function newLayer(style: CineStyle, colors: [string, string, string], patch: Partial<CineLayer> = {}): CineLayer {
  const { params, ...rest } = patch;
  return {
    id: newLayerId(),
    blend: "normal",
    opacity: 1,
    mask: "none",
    seed: 7,
    visible: true,
    ...rest,
    style,
    colors,
    params: { ...defaultParams(style), ...(params ?? {}) },
  };
}

const clamp = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : def;
  return Math.min(max, Math.max(min, n));
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);
const HEX = /^#[0-9a-f]{6}$/i;
const color = (v: unknown, def: string) => (typeof v === "string" && HEX.test(v) ? v : def);

export function normalizeLayer(raw: Partial<CineLayer> | undefined, fallbackColors: [string, string, string]): CineLayer {
  const style = oneOf(raw?.style, CINE_STYLES, "mesh");
  const params: Record<string, number> = {};
  for (const s of STYLE_PARAMS[style]) params[s.key] = clamp(raw?.params?.[s.key], s.min, s.max, s.def);
  const cols = Array.isArray(raw?.colors) ? raw.colors : [];
  return {
    id: typeof raw?.id === "string" && raw.id ? raw.id : newLayerId(),
    style,
    colors: [color(cols[0], fallbackColors[0]), color(cols[1], fallbackColors[1]), color(cols[2], fallbackColors[2])],
    params,
    blend: oneOf(raw?.blend, BLEND_MODES, "normal"),
    opacity: clamp(raw?.opacity, 0, 1, 1),
    mask: oneOf(raw?.mask, LAYER_MASKS, "none"),
    seed: Math.round(clamp(raw?.seed, 0, 1e7, 7)),
    visible: raw?.visible !== false,
  };
}

export function normalizeCine(raw: Partial<CineConfig> | undefined, fallbackColors: [string, string, string]): CineConfig {
  const layers = (Array.isArray(raw?.layers) ? raw.layers : []).slice(0, MAX_LAYERS).map((l) => normalizeLayer(l, fallbackColors));
  const f: Partial<CineFinish> = raw?.finish ?? {};
  const c: Partial<CineCamera> = raw?.camera ?? {};
  return {
    version: 1,
    speed: clamp(raw?.speed, 0.25, 3, 1),
    layers: layers.length ? layers : [newLayer("mesh", fallbackColors)],
    finish: {
      grain: clamp(f.grain, 0, 1, DEFAULT_FINISH.grain),
      vignette: clamp(f.vignette, 0, 1, DEFAULT_FINISH.vignette),
      chroma: clamp(f.chroma, 0, 1, 0),
      blur: clamp(f.blur, 0, 1, 0),
      exposure: clamp(f.exposure, -1, 1, 0),
      contrast: clamp(f.contrast, 0.5, 1.5, 1),
      saturation: clamp(f.saturation, 0, 2, 1),
      temperature: clamp(f.temperature, -1, 1, 0),
      look: oneOf(f.look, LOOKS, "none"),
      lookAmount: clamp(f.lookAmount, 0, 1, 1),
    },
    camera: { pan: clamp(c.pan, 0, 1, 0), zoom: clamp(c.zoom, 0, 1, 0), tilt: clamp(c.tilt, 0, 1, 0) },
  };
}

/** Deja un LoopConfig listo para dibujar: período válido y, si es cinematográfico, todo acotado. */
export function normalizeLoop(config: LoopConfig): LoopConfig {
  const period = clamp(config.period, MIN_PERIOD, MAX_PERIOD, 16);
  if (!config.cine) return period === config.period ? config : { ...config, period };
  const cine = normalizeCine(config.cine, config.colors);
  const first = cine.layers.find((l) => l.visible) ?? cine.layers[0];
  return { ...config, period, cine, preset: FALLBACK_PRESET[first.style], colors: first.colors };
}

export function isCinematic(config: LoopConfig): config is LoopConfig & { cine: CineConfig } {
  return !!config.cine && Array.isArray(config.cine.layers);
}

/** Cantidad entera de vueltas para movimientos discretos: garantiza que la fase 1 sea igual a la 0. */
export function cycles(base: number, speed: number): number {
  return Math.max(1, Math.round(base * speed));
}

/** Plan necesario para usar una configuración (para avisar antes de guardar o exportar). */
export function requiredFeatures(config: LoopConfig): Array<"loops_cinematic" | "loops_layers"> {
  if (!config.cine) return [];
  const out: Array<"loops_cinematic" | "loops_layers"> = ["loops_cinematic"];
  if (config.cine.layers.length > 1) out.push("loops_layers");
  return out;
}

/** Aplica los colores del kit de marca a todas las capas y al fondo. */
export function applyBrandColors(config: LoopConfig, palette: { primary: string; secondary: string; accents: string[]; background: string }): LoopConfig {
  const accent = palette.accents[0] ?? palette.secondary;
  const set: [string, string, string] = [palette.primary, palette.secondary, accent];
  // Cada capa rota la paleta para que no queden todas iguales.
  const rot = (i: number): [string, string, string] => [set[i % 3], set[(i + 1) % 3], set[(i + 2) % 3]];
  return {
    ...config,
    colors: set,
    background: palette.background,
    cine: config.cine ? { ...config.cine, layers: config.cine.layers.map((l, i) => ({ ...l, colors: rot(i) })) } : undefined,
  };
}
