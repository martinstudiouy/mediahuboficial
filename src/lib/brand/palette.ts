/**
 * Saca la paleta de una imagen (por ejemplo, una "hoja de marca" exportada de Canva).
 * k-means sobre una muestra de píxeles; descarta transparentes y ordena por presencia.
 */

export interface Swatch {
  hex: string;
  /** Fracción de píxeles (0 a 1). */
  share: number;
}

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

/** Generador determinista para que la misma imagen dé siempre la misma paleta. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function extractPalette(rgba: Uint8ClampedArray, k = 6, maxSamples = 6000): Swatch[] {
  const pts: Array<[number, number, number]> = [];
  const total = rgba.length / 4;
  const step = Math.max(1, Math.floor(total / maxSamples));
  for (let i = 0; i < total; i += step) {
    const a = rgba[i * 4 + 3];
    if (a < 128) continue;
    pts.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
  }
  if (pts.length === 0) return [];
  const kk = Math.min(k, pts.length);
  const rand = rng(pts.length * 2654435761);

  // k-means++: centros iniciales separados entre sí.
  const centers: Array<[number, number, number]> = [pts[Math.floor(rand() * pts.length)]];
  const d2 = (p: number[], c: number[]) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
  while (centers.length < kk) {
    const dists = pts.map((p) => Math.min(...centers.map((c) => d2(p, c))));
    const sum = dists.reduce((a, b) => a + b, 0);
    if (sum === 0) break;
    let r = rand() * sum;
    let idx = 0;
    while (r > dists[idx] && idx < dists.length - 1) r -= dists[idx++];
    centers.push([...pts[idx]] as [number, number, number]);
  }

  const assign = new Array<number>(pts.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    let moved = false;
    pts.forEach((p, i) => {
      let best = 0;
      let bd = Infinity;
      centers.forEach((c, j) => {
        const d = d2(p, c);
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      if (assign[i] !== best) moved = true;
      assign[i] = best;
    });
    const sums = centers.map(() => [0, 0, 0, 0]);
    pts.forEach((p, i) => {
      const s = sums[assign[i]];
      s[0] += p[0];
      s[1] += p[1];
      s[2] += p[2];
      s[3]++;
    });
    sums.forEach((s, j) => {
      if (s[3]) centers[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    });
    if (!moved && iter > 0) break;
  }

  const counts = centers.map(() => 0);
  assign.forEach((a) => counts[a]++);
  const swatches = centers
    .map((c, j) => ({ hex: toHex(c[0], c[1], c[2]), share: counts[j] / pts.length, rgb: c }))
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share);

  // Une colores casi iguales.
  const out: typeof swatches = [];
  for (const s of swatches) {
    const twin = out.find((o) => d2(o.rgb, s.rgb) < 18 * 18 * 3);
    if (twin) twin.share += s.share;
    else out.push(s);
  }
  return out.map(({ hex, share }) => ({ hex, share }));
}

/** Luminancia relativa (WCAG) de un #hex. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Saturación aproximada (0 a 1), para elegir los colores "de marca" y no los grises. */
function saturation(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

/**
 * Propone una paleta del kit: el fondo es el color más oscuro presente, el texto el que más
 * contrasta con él, y primario/secundario los más saturados. El usuario confirma antes de guardar.
 */
export function suggestPalette(swatches: Swatch[]): { primary: string; secondary: string; accents: string[]; background: string; text: string } | null {
  if (swatches.length === 0) return null;
  const byDark = [...swatches].sort((a, b) => luminance(a.hex) - luminance(b.hex));
  const background = luminance(byDark[0].hex) < 0.08 ? byDark[0].hex : "#000000";
  const text = contrast("#ffffff", background) >= contrast("#111111", background) ? "#ffffff" : "#111111";
  const colorful = swatches
    .filter((s) => s.hex !== background && saturation(s.hex) > 0.25)
    .sort((a, b) => saturation(b.hex) * Math.sqrt(b.share) - saturation(a.hex) * Math.sqrt(a.share));
  const pool = colorful.length ? colorful : swatches.filter((s) => s.hex !== background);
  const primary = pool[0]?.hex ?? "#0a84ff";
  const secondary = pool[1]?.hex ?? primary;
  const accents = pool.slice(2, 8).map((s) => s.hex);
  return { primary, secondary, accents, background, text };
}

/** Lee una imagen del usuario y devuelve sus píxeles reducidos (solo navegador). */
export async function imagePixels(file: Blob, size = 160): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("NO_CANVAS");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return ctx.getImageData(0, 0, w, h).data;
}
