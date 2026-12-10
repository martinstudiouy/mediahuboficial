/**
 * Motor de loops generativos. Cada preset es una función pura de la fase (0→1):
 * el cuadro final es idéntico al primero, así el loop no tiene salto ni al
 * proyectarse ni al exportarse como video.
 */

import type { CineConfig } from "./cine";

export type LoopPreset = "aurora" | "bokeh" | "waves" | "rays" | "particles" | "horizon" | "gradient";

export interface LoopConfig {
  preset: LoopPreset;
  /** Tres colores de luz y un color de fondo. */
  colors: [string, string, string];
  background: string;
  /** Duración del ciclo en segundos (también la del video exportado). */
  period: number;
  /** Cantidad de elementos/intensidad, 0.3–2. */
  density: number;
  /** Desenfoque suave, 0–1. */
  softness: number;
  seed: number;
  vignette: boolean;
  /** Loop cinematográfico (WebGL2). Si falta, se usa el estilo 2D de `preset`. */
  cine?: CineConfig;
}

export const PRESETS: LoopPreset[] = ["aurora", "bokeh", "waves", "rays", "particles", "horizon", "gradient"];

export const DEFAULT_LOOP: LoopConfig = {
  preset: "aurora",
  colors: ["#3d8bff", "#9b6bff", "#20c9a6"],
  background: "#05070a",
  period: 16,
  density: 1,
  softness: 0.6,
  seed: 7,
  vignette: true,
};

/** Paletas de partida para el creador (originales de Mediahub). */
export const PALETTES: Array<{ name: string; colors: [string, string, string]; background: string }> = [
  { name: "Amanecer", colors: ["#ff7a45", "#ff3d71", "#ffc857"], background: "#120509" },
  { name: "Océano", colors: ["#3d8bff", "#20c9a6", "#7fdbff"], background: "#03080f" },
  { name: "Adoración", colors: ["#9b6bff", "#ff3d71", "#3d8bff"], background: "#07040d" },
  { name: "Bosque", colors: ["#30d158", "#64d2ff", "#f2f2f7"], background: "#030805" },
  { name: "Oro", colors: ["#ffc857", "#d9b26a", "#fff3d6"], background: "#0b0803" },
  { name: "Brasa", colors: ["#ff3b30", "#ff7a45", "#ffa51f"], background: "#0d0302" },
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
};

const TAU = Math.PI * 2;

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, phase: number, c: LoopConfig) => void;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.45, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const aurora: Draw = (ctx, w, h, p, c) => {
  const rand = mulberry32(c.seed);
  const n = Math.round(4 + c.density * 3);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const fx = 1 + Math.floor(rand() * 2);
    const fy = 1 + Math.floor(rand() * 2);
    const ox = rand() * TAU;
    const oy = rand() * TAU;
    const x = w * (0.5 + 0.38 * Math.sin(p * TAU * fx + ox));
    const y = h * (0.5 + 0.34 * Math.cos(p * TAU * fy + oy));
    const r = Math.max(w, h) * (0.32 + 0.25 * c.softness + rand() * 0.15);
    glow(ctx, x, y, r, c.colors[i % 3], 0.38);
  }
  ctx.globalCompositeOperation = "source-over";
};

const bokeh: Draw = (ctx, w, h, p, c) => {
  const rand = mulberry32(c.seed);
  aurora(ctx, w, h, p, { ...c, density: 0.3 });
  const n = Math.round(26 * c.density);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const x0 = rand();
    const y0 = rand();
    const f = 1 + Math.floor(rand() * 2);
    const ph = rand() * TAU;
    const x = w * (x0 + 0.05 * Math.sin(p * TAU * f + ph));
    const y = h * (y0 + 0.06 * Math.cos(p * TAU * f + ph));
    const r = Math.min(w, h) * (0.025 + rand() * 0.07);
    const a = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(p * TAU * f + ph * 2));
    const color = c.colors[i % 3];
    const g = ctx.createRadialGradient(x, y, r * (1 - c.softness * 0.8), x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
};

const waves: Draw = (ctx, w, h, p, c) => {
  const rand = mulberry32(c.seed);
  const layers = Math.round(3 + c.density * 2);
  ctx.globalCompositeOperation = "lighter";
  for (let l = 0; l < layers; l++) {
    const base = h * (0.45 + (l / layers) * 0.45);
    const amp = h * (0.04 + rand() * 0.05);
    const k = 1 + Math.floor(rand() * 3);
    const f = 1 + Math.floor(rand() * 2);
    const ph = rand() * TAU;
    const color = c.colors[l % 3];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += Math.max(4, w / 160)) {
      const t = x / w;
      const y = base + amp * Math.sin(t * TAU * k + p * TAU * f + ph) + amp * 0.5 * Math.sin(t * TAU * (k + 1) - p * TAU * f);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, base - amp, 0, h);
    g.addColorStop(0, rgba(color, 0.32));
    g.addColorStop(1, rgba(color, 0.02));
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
};

const rays: Draw = (ctx, w, h, p, c) => {
  const rand = mulberry32(c.seed);
  glow(ctx, w * 0.5, -h * 0.1, Math.max(w, h) * 0.9, c.colors[0], 0.45);
  const n = Math.round(8 + c.density * 8);
  ctx.globalCompositeOperation = "lighter";
  const cx = w * 0.5;
  const cy = -h * 0.15;
  const len = Math.hypot(w, h) * 1.2;
  for (let i = 0; i < n; i++) {
    const baseAngle = Math.PI / 2 + (rand() - 0.5) * 1.6;
    const sway = 0.06 * Math.sin(p * TAU + rand() * TAU);
    const width = 0.015 + rand() * 0.05 * (1 + c.softness);
    const a = baseAngle + sway;
    const alpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(p * TAU * (1 + (i % 2)) + i));
    const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.addColorStop(0, rgba(c.colors[(i % 2) + 1], alpha));
    g.addColorStop(1, rgba(c.colors[(i % 2) + 1], 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - width) * len, cy + Math.sin(a - width) * len);
    ctx.lineTo(cx + Math.cos(a + width) * len, cy + Math.sin(a + width) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
};

const particles: Draw = (ctx, w, h, p, c) => {
  const rand = mulberry32(c.seed);
  glow(ctx, w * 0.5, h * 1.05, Math.max(w, h) * 0.8, c.colors[0], 0.35);
  const n = Math.round(120 * c.density);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const x0 = rand();
    const y0 = rand();
    const laps = 1 + Math.floor(rand() * 2);
    const ph = rand() * TAU;
    // Sube y da la vuelta exacta en un ciclo: sin salto.
    const y = (((y0 - p * laps) % 1) + 1) % 1;
    const x = x0 + 0.015 * Math.sin(p * TAU * laps + ph);
    const r = Math.min(w, h) * (0.0015 + rand() * 0.004) * (1 + c.softness);
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p * TAU * 2 + ph));
    const fade = Math.sin(y * Math.PI);
    glow(ctx, x * w, y * h, r * 4, c.colors[i % 3], 0.9 * twinkle * fade);
  }
  ctx.globalCompositeOperation = "source-over";
};

const horizon: Draw = (ctx, w, h, p, c) => {
  const horizonY = h * 0.55;
  glow(ctx, w * 0.5, horizonY, Math.max(w, h) * 0.55, c.colors[0], 0.5);
  ctx.strokeStyle = rgba(c.colors[1], 0.55);
  ctx.lineWidth = Math.max(1, h / 540);
  const rows = Math.round(10 + c.density * 6);
  // Líneas horizontales que avanzan hacia la cámara: una fila por ciclo, sin salto.
  for (let i = 0; i < rows; i++) {
    const t = (i + p) / rows;
    const y = horizonY + (h - horizonY) * t * t;
    ctx.globalAlpha = t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  const cols = Math.round(12 + c.density * 8);
  for (let i = -cols; i <= cols; i++) {
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(w / 2 + (i / cols) * w * 0.08, horizonY);
    ctx.lineTo(w / 2 + (i / cols) * w * 1.6, h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  glow(ctx, w * (0.5 + 0.2 * Math.sin(p * TAU)), horizonY - h * 0.2, w * 0.35, c.colors[2], 0.25);
};

const gradient: Draw = (ctx, w, h, p, c) => {
  const a = p * TAU;
  const x = Math.cos(a) * w * 0.6;
  const y = Math.sin(a) * h * 0.6;
  const g = ctx.createLinearGradient(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y);
  g.addColorStop(0, rgba(c.colors[0], 0.85));
  g.addColorStop(0.5, rgba(c.colors[1], 0.65));
  g.addColorStop(1, rgba(c.colors[2], 0.85));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  aurora(ctx, w, h, p, { ...c, density: 0.2 });
};

const DRAW: Record<LoopPreset, Draw> = { aurora, bokeh, waves, rays, particles, horizon, gradient };

/** Dibuja un cuadro del loop en la fase indicada (0 a 1). */
export function drawLoopFrame(ctx: CanvasRenderingContext2D, w: number, h: number, phase: number, config: LoopConfig): void {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = config.background;
  ctx.fillRect(0, 0, w, h);
  DRAW[config.preset](ctx, w, h, ((phase % 1) + 1) % 1, config);
  if (config.vignette) {
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.6)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
