/**
 * Galería de loops cinematográficos de Mediahub (originales). Cada preset es un
 * LoopConfig completo; el nombre se traduce con la clave `cine.p.<id>`.
 */

import { DEFAULT_CAMERA, DEFAULT_FINISH, FALLBACK_PRESET, newLayer, type CineCamera, type CineFinish, type CineLayer, type CineStyle } from "./cine";
import { DEFAULT_LOOP, type LoopConfig } from "./presets";

export const GALLERY_CATEGORIES = ["worship", "celebration", "reflection", "christmas", "easter", "youth"] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export interface GalleryPreset {
  id: string;
  category: GalleryCategory;
  config: LoopConfig;
}

type Cols = [string, string, string];
type LayerSpec = [CineStyle, Cols, Record<string, number>?, Partial<Omit<CineLayer, "style" | "colors" | "params">>?];

function preset(
  id: string,
  category: GalleryCategory,
  background: string,
  layers: LayerSpec[],
  opts: { period?: number; speed?: number; finish?: Partial<CineFinish>; camera?: Partial<CineCamera> } = {},
): GalleryPreset {
  const built = layers.map(([style, colors, params, extra], i) => ({ ...newLayer(style, colors, { params, seed: 11 + i * 97, ...extra }), id: `${id}-${i}` }));
  return {
    id,
    category,
    config: {
      ...DEFAULT_LOOP,
      preset: FALLBACK_PRESET[built[0].style],
      colors: built[0].colors,
      background,
      period: opts.period ?? 20,
      seed: 7,
      cine: {
        version: 1,
        speed: opts.speed ?? 1,
        layers: built,
        finish: { ...DEFAULT_FINISH, ...opts.finish },
        camera: { ...DEFAULT_CAMERA, ...opts.camera },
      },
    },
  };
}

const GOLD: Cols = ["#ffd88a", "#ffb347", "#fff4dc"];
const WHITE_BLUE: Cols = ["#e8f1ff", "#7fb2ff", "#ffffff"];

export const GALLERY: GalleryPreset[] = [
  // Adoración
  preset("glory", "worship", "#07060a", [
    ["smoke", ["#2a1c3d", "#5b3a6e", "#c58b5a"], { density: 0.7, scale: 1.3 }],
    ["rays", GOLD, { intensity: 1.8, count: 16, haze: 0.7, spread: 0.7 }, { blend: "screen" }],
  ], { finish: { grain: 0.18, vignette: 0.45, look: "warm", lookAmount: 0.6 }, camera: { zoom: 0.4 } }),
  preset("presence", "worship", "#06050f", [
    ["mesh", ["#2b1b6b", "#0d3a8c", "#5a2a82"], { softness: 0.7, motion: 0.4 }],
    ["bokeh", ["#a98bff", "#6fb6ff", "#ffffff"], { count: 26, depth: 0.8, brightness: 0.8 }, { blend: "screen", opacity: 0.85 }],
  ], { finish: { vignette: 0.4, grain: 0.12 } }),
  preset("holy", "worship", "#03050c", [
    ["mesh", ["#0a1430", "#14285a", "#050a1c"], { softness: 0.8 }],
    ["rays", WHITE_BLUE, { originY: 1.1, count: 22, spread: 0.6, intensity: 1.8, haze: 0.7 }, { blend: "screen" }],
    ["particles", ["#cfe0ff", "#ffffff", "#9cc3ff"], { density: 0.8, size: 1.1 }, { blend: "add", opacity: 0.8 }],
  ], { finish: { look: "cool", lookAmount: 0.5, vignette: 0.5 } }),
  preset("river", "worship", "#020a12", [
    ["water", ["#1f8fd1", "#04324f", "#bff2ff"], { caustics: 1.1, ripple: 0.5, shafts: 0.6 }],
  ], { speed: 0.8, finish: { grain: 0.1, vignette: 0.35 }, camera: { pan: 0.3 } }),
  preset("borealis", "worship", "#02060a", [
    ["nebula", ["#0b3b3a", "#103a5c", "#bfffe8"], { stars: 0.7, intensity: 0.5, dust: 0.2 }],
    ["smoke", ["#1fd6a0", "#3d8bff", "#a86bff"], { density: 1.4, turbulence: 0.7, scale: 1.1, flow: 0.6, contrast: 1.4 }, { blend: "screen" }],
  ], { finish: { vignette: 0.35 } }),
  preset("altar", "worship", "#0a0403", [
    ["smoke", ["#2a0f08", "#6b2a12", "#c4652a"], { density: 0.6, height: 0.6 }],
    ["embers", ["#ff9a3d", "#ffcf6b", "#ff5a2a"], { density: 0.8, heat: 0.6 }, { blend: "add" }],
  ], { finish: { look: "film", lookAmount: 0.6, grain: 0.2 } }),

  // Celebración
  preset("festival", "celebration", "#08040c", [
    ["bokeh", ["#ff3d71", "#ffc857", "#3dd6ff"], { count: 45, size: 0.07, brightness: 1.2, drift: 0.7 }],
    ["flares", ["#ff7a45", "#9b6bff", "#ffffff"], { flare: 0.5, leaks: 0.8 }, { blend: "screen", opacity: 0.8 }],
  ], { speed: 1.4, finish: { vignette: 0.3, chroma: 0.25 } }),
  preset("confetti", "celebration", "#0a0812", [
    ["mesh", ["#311447", "#12224a", "#3d1230"], { softness: 0.8 }],
    ["shapes", ["#ffc857", "#ff3d71", "#3dd6ff"], { shape: 0, motion: 3, count: 30, size: 0.025, stroke: 1, spread: 1, glow: 0.2 }],
  ], { speed: 1.3 }),
  preset("joy", "celebration", "#1a0610", [
    ["mesh", ["#ff6a3d", "#ff2d7a", "#ffc23d"], { softness: 0.55, motion: 0.7, swirl: 0.7 }],
    ["particles", ["#ffffff", "#fff0c2", "#ffd6e8"], { direction: 1, density: 0.7, size: 1.4 }, { blend: "add", opacity: 0.7 }],
  ], { speed: 1.2, finish: { grain: 0.12 } }),
  preset("neon", "celebration", "#040208", [
    ["shapes", ["#ff2bd6", "#2bf0ff", "#8a5bff"], { shape: 4, motion: 1, count: 9, size: 0.14, stroke: 0.08, spread: 0.7, glow: 0.8 }],
    ["bokeh", ["#ff2bd6", "#2bf0ff", "#8a5bff"], { count: 20, brightness: 0.6 }, { blend: "screen", opacity: 0.6 }],
  ], { speed: 1.5, finish: { chroma: 0.4, vignette: 0.45 } }),
  preset("sparkle", "celebration", "#06040a", [
    ["flares", ["#ffb347", "#ff6aa8", "#fff6e0"], { posX: 0.25, posY: 0.75, flare: 1, streak: 0.8 }],
    ["particles", ["#fff6e0", "#ffd88a", "#ffffff"], { density: 1.2, twinkle: 0.9, glow: 1.4 }, { blend: "add" }],
  ], { finish: { look: "golden", lookAmount: 0.5 } }),

  // Reflexión
  preset("mist", "reflection", "#0b0e12", [
    ["smoke", ["#56657a", "#8d9cb0", "#e3eaf2"], { density: 1.2, height: 0.7, turbulence: 0.35 }],
  ], { period: 30, speed: 0.6, finish: { grain: 0.2, vignette: 0.5, look: "faded", lookAmount: 0.7 }, camera: { pan: 0.4, zoom: 0.2 } }),
  preset("calm-dawn", "reflection", "#0b0d18", [
    ["clouds", ["#1d2a52", "#e8916a", "#ffd9a0"], { sun: 0.3, cover: 0.5, horizon: 0.35 }],
  ], { period: 30, speed: 0.6, finish: { grain: 0.12, look: "film", lookAmount: 0.5 }, camera: { pan: 0.3 } }),
  preset("still-waters", "reflection", "#02070c", [
    ["water", ["#3a6f8f", "#0a1e2e", "#d7f3ff"], { caustics: 0.6, ripple: 0.3, depth: 0.7, shafts: 0.3 }],
  ], { period: 30, speed: 0.5, finish: { vignette: 0.45, look: "cool", lookAmount: 0.4 } }),
  preset("ink", "reflection", "#f1ede6", [
    ["ink", ["#1c1c1e", "#3a3a3c", "#0a0a0a"], { warp: 1.2, sharpness: 0.7, flow: 0.4 }],
  ], { period: 24, speed: 0.7, finish: { grain: 0.25, vignette: 0.25 } }),
  preset("breathe", "reflection", "#0c0f14", [
    ["mesh", ["#1d3557", "#6a8caf", "#8a6c9f"], { points: 5, softness: 0.45, motion: 0.6, swirl: 0.7 }],
  ], { period: 32, speed: 0.6, finish: { grain: 0.18, vignette: 0.4 }, camera: { zoom: 0.6 } }),

  // Navidad
  preset("snow", "christmas", "#050a14", [
    ["bokeh", ["#ffcf7a", "#ff9a5a", "#fff2d6"], { count: 22, depth: 0.9, brightness: 0.7 }],
    ["particles", ["#ffffff", "#e6f0ff", "#ffffff"], { direction: 2, density: 1.3, size: 1.6, twinkle: 0.2 }, { blend: "screen" }],
  ], { finish: { vignette: 0.45, look: "cool", lookAmount: 0.3 } }),
  preset("bethlehem", "christmas", "#020412", [
    ["nebula", ["#0a1640", "#1b0f3a", "#9fb8ff"], { stars: 0.9, intensity: 0.6 }],
    ["flares", ["#ffe2a8", "#7fa8ff", "#ffffff"], { posX: 0.5, posY: 0.78, flare: 1.2, streak: 1, leaks: 0.2 }, { blend: "screen" }],
  ], { period: 24, finish: { vignette: 0.5 } }),
  preset("tree-lights", "christmas", "#060302", [
    ["bokeh", ["#ff3b30", "#30d158", "#ffc857"], { count: 50, size: 0.06, twinkle: 0.8, brightness: 1.1 }],
  ], { finish: { vignette: 0.4, look: "warm", lookAmount: 0.4, grain: 0.15 } }),
  preset("silent-night", "christmas", "#01030a", [
    ["nebula", ["#12306e", "#1f4a8c", "#cfe0ff"], { stars: 1, twinkle: 0.7, intensity: 1.1, dust: 0.4 }],
    ["particles", ["#ffffff", "#dfe9ff", "#ffffff"], { direction: 2, density: 0.6, size: 1 }, { blend: "add", opacity: 0.7 }],
  ], { period: 30, speed: 0.7 }),
  preset("candles", "christmas", "#080402", [
    ["bokeh", ["#ffb347", "#ff8a3d", "#ffe2a8"], { count: 30, depth: 0.95, size: 0.1 }],
    ["embers", ["#ffcf6b", "#ff9a3d", "#fff0c2"], { density: 0.5, rise: 0.3, heat: 0.2 }, { blend: "add" }],
  ], { finish: { look: "golden", lookAmount: 0.5 } }),

  // Pascua
  preset("empty-tomb", "easter", "#0a0a14", [
    ["clouds", ["#2b2f5a", "#f0a070", "#ffe7b0"], { sun: 0.45, cover: 0.45, glow: 1.4 }],
    ["rays", GOLD, { originY: 0.75, originX: 0.5, intensity: 0.8, count: 20 }, { blend: "screen", opacity: 0.8 }],
  ], { period: 24, finish: { look: "film", lookAmount: 0.5 } }),
  preset("risen", "easter", "#0a0704", [
    ["rays", ["#fff1c4", "#ffbf5a", "#ffffff"], { originY: 0.55, intensity: 1.6, spread: 0.7, count: 26 }],
    ["flares", ["#ffd88a", "#ff9a5a", "#ffffff"], { posX: 0.5, posY: 0.55, flare: 0.9, leaks: 0.5 }, { blend: "screen" }],
  ], { finish: { vignette: 0.45, grain: 0.15 }, camera: { zoom: 0.5 } }),
  preset("cross", "easter", "#07060a", [
    ["smoke", ["#1a1420", "#3a2c3e", "#8a6a5a"], { density: 0.7 }],
    ["shapes", ["#ffe2b0", "#ffd088", "#ffffff"], { shape: 2, motion: 1, count: 1, size: 0.22, stroke: 0.1, glow: 0.7 }, { blend: "screen" }],
  ], { period: 24, speed: 0.6, finish: { vignette: 0.55, grain: 0.18 } }),
  preset("garden", "easter", "#071008", [
    ["mesh", ["#2f7a4a", "#e88fb0", "#f4e4a8"], { softness: 0.6, motion: 0.5 }],
    ["bokeh", ["#ffffff", "#ffe0ec", "#fff6c8"], { count: 24, brightness: 0.6, depth: 0.85 }, { blend: "screen", opacity: 0.8 }],
  ], { finish: { look: "warm", lookAmount: 0.3 } }),
  preset("new-day", "easter", "#0c1220", [
    ["clouds", ["#3d6bb3", "#ffb38a", "#fff4d6"], { sun: 0.75, cover: 0.4, horizon: 0.3 }],
    ["particles", ["#fff6e0", "#ffffff", "#ffe6b0"], { direction: 1, density: 0.5, size: 1.2 }, { blend: "add", opacity: 0.6 }],
  ], { period: 24 }),

  // Jóvenes
  preset("pulse", "youth", "#050208", [
    ["mesh", ["#1a0630", "#06142e", "#2a0620"], { softness: 0.8 }],
    ["shapes", ["#ff2bd6", "#7a5bff", "#2bf0ff"], { shape: 4, motion: 1, count: 1, size: 0.3, stroke: 0.05, glow: 0.9 }, { blend: "screen" }],
  ], { speed: 2, finish: { chroma: 0.5, vignette: 0.4 } }),
  preset("hyper", "youth", "#030305", [
    ["shapes", ["#2bf0ff", "#ffffff", "#ff2bd6"], { shape: 1, motion: 2, count: 18, size: 0.2, stroke: 0.1, spread: 0.9, glow: 0.5 }],
  ], { speed: 1.5, finish: { chroma: 0.7, grain: 0.25 }, camera: { tilt: 0.6, zoom: 0.5 } }),
  preset("galaxy", "youth", "#020108", [
    ["nebula", ["#5a1a8c", "#1a3a9c", "#ff8ad8"], { intensity: 1.4, swirl: 0.7, stars: 0.8 }],
    ["particles", ["#ffffff", "#d6c8ff", "#9fd8ff"], { direction: 0, density: 1, size: 1.2 }, { blend: "add", opacity: 0.8 }],
  ], { speed: 1.2, finish: { vignette: 0.4 } }),
  preset("liquid", "youth", "#050510", [
    ["ink", ["#ff2bd6", "#2bf0ff", "#fff36b"], { warp: 1.6, scale: 1.2, sharpness: 0.3, flow: 0.8 }],
  ], { speed: 1.3, finish: { saturation: 1.2, grain: 0.15 } }),
  preset("blaze", "youth", "#0a0202", [
    ["smoke", ["#3a0606", "#8a1a0a", "#ff5a1a"], { density: 0.8, turbulence: 0.8, height: 0.7 }],
    ["embers", ["#ff5a1a", "#ffb03d", "#ffe08a"], { density: 1.6, rise: 0.8, size: 2, heat: 0.8 }, { blend: "add" }],
  ], { speed: 1.4, finish: { contrast: 1.15, grain: 0.2 } }),
  preset("polygons", "youth", "#06060c", [
    ["bokeh", ["#7a5bff", "#2b8cff", "#ff5bb0"], { count: 18, brightness: 0.5 }],
    ["shapes", ["#9b6bff", "#3dd6ff", "#ff6aa8"], { shape: 3, motion: 0, count: 10, size: 0.08, stroke: 0.12, spread: 0.85, sides: 6, glow: 0.5 }, { blend: "screen" }],
  ], { speed: 1.2, finish: { chroma: 0.3 } }),
];

export function galleryByCategory(category: GalleryCategory): GalleryPreset[] {
  return GALLERY.filter((p) => p.category === category);
}
