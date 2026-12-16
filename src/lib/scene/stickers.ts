/**
 * Catálogo de stickers de Mediahub (diseños originales). Hay dos tipos:
 * - "icon": un símbolo vectorial (cruz, paloma, corona…) dentro de una insignia con degradé.
 * - "text": una frase corta en una píldora (Amén, Aleluya…). El texto sale del idioma
 *   de quien lo coloca y queda guardado en el sticker ubicado.
 */
import type { PlacedSticker } from "@/lib/live/types";

export type StickerCategory = "faith" | "celebration" | "words" | "signs";

export interface StickerDef {
  id: string;
  category: StickerCategory;
  kind: "icon" | "text";
  /** Degradé de la insignia o píldora. */
  colors: [string, string];
  /** Color del símbolo o del texto. */
  ink: string;
  /** Inclinación en grados (le da aire de sticker). */
  tilt?: number;
  /** Trazados SVG en un lienzo de 64×64 (solo "icon"). */
  paths?: string[];
  /** Forma de la insignia. */
  shape?: "circle" | "blob" | "burst";
}

const VIOLET: [string, string] = ["#6E4BFF", "#A996FF"];
const SUNSET: [string, string] = ["#FF7A59", "#FF4D8D"];
const GOLD: [string, string] = ["#FFB547", "#FFE08A"];
const SKY: [string, string] = ["#2B8CFF", "#7FDBFF"];
const MINT: [string, string] = ["#20C9A6", "#9CF2D7"];
const NIGHT: [string, string] = ["#15141E", "#2A2740"];
const CREAM: [string, string] = ["#F3F1EC", "#FFFFFF"];

export const STICKERS: StickerDef[] = [
  // Fe
  { id: "cross", category: "faith", kind: "icon", colors: VIOLET, ink: "#fff", shape: "circle", paths: ["M28 12h8v14h12v8H36v22h-8V34H16v-8h12z"] },
  { id: "dove", category: "faith", kind: "icon", colors: SKY, ink: "#fff", shape: "blob", paths: ["M6 38c7 0 13-2 18-6-1-9 3-17 10-21-1 7 1 12 5 15 2-4 5-6 9-6l10-2-8 6c1 12-8 24-24 24-6 0-11-2-14-5l-9 4 3-6c0-1 0-2 0-3z M47 24a2 2 0 1 0 0.1 0z"] },
  { id: "crown", category: "faith", kind: "icon", colors: GOLD, ink: "#5a3a00", shape: "burst", paths: ["M12 44l-2-24 12 10 10-16 10 16 12-10-2 24z", "M12 48h40v6H12z"] },
  { id: "heart", category: "faith", kind: "icon", colors: SUNSET, ink: "#fff", shape: "circle", paths: ["M32 52S12 40 12 26c0-7 5-12 11-12 4 0 7 2 9 5 2-3 5-5 9-5 6 0 11 5 11 12 0 14-20 26-20 26z"] },
  { id: "flame", category: "faith", kind: "icon", colors: SUNSET, ink: "#FFE08A", shape: "blob", paths: ["M32 8c2 10 14 14 14 28 0 9-6 16-14 16s-14-7-14-16c0-6 3-10 6-13 0 5 2 8 5 9-1-9 1-17 3-24z"] },
  { id: "hands", category: "faith", kind: "icon", colors: VIOLET, ink: "#fff", shape: "circle", paths: ["M30.5 8c-3 6-4.5 15-4.5 23l-8 9v14h12.5zM33.5 8v46H46V40l-8-9c0-8-1.5-17-4.5-23z"] },
  { id: "bible", category: "faith", kind: "icon", colors: NIGHT, ink: "#FFE08A", shape: "circle", paths: ["M16 12h24a8 8 0 0 1 8 8v32H24a8 8 0 0 1-8-8z M30 20v8h-6v4h6v12h4V32h6v-4h-6v-8z"] },
  { id: "light", category: "faith", kind: "icon", colors: GOLD, ink: "#fff", shape: "burst", paths: ["M32 20a12 12 0 1 1 0 24 12 12 0 0 1 0-24z", "M30 6h4v8h-4zM30 50h4v8h-4zM6 30h8v4H6zM50 30h8v4h-8zM13 16l3-3 6 6-3 3zM42 45l3-3 6 6-3 3zM13 48l6-6 3 3-6 6zM42 19l6-6 3 3-6 6z"] },
  // Celebración
  { id: "star", category: "celebration", kind: "icon", colors: GOLD, ink: "#fff", shape: "circle", paths: ["M32 8l7 15 16 2-12 11 3 16-14-8-14 8 3-16L9 25l16-2z"] },
  { id: "sparkles", category: "celebration", kind: "icon", colors: VIOLET, ink: "#fff", shape: "blob", paths: ["M26 10l4 12 12 4-12 4-4 12-4-12-12-4 12-4z", "M46 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"] },
  { id: "music", category: "celebration", kind: "icon", colors: MINT, ink: "#fff", shape: "circle", paths: ["M26 14l24-6v30a7 7 0 1 1-4-6V18l-16 4v22a7 7 0 1 1-4-6z"] },
  { id: "party", category: "celebration", kind: "icon", colors: SUNSET, ink: "#fff", shape: "burst", paths: ["M12 54l12-34 20 20z", "M38 12l4 4-4 4-4-4zM50 24l3 3-3 3-3-3zM44 6h3v6h-3z"] },
  { id: "sun", category: "celebration", kind: "icon", colors: GOLD, ink: "#c2410c", shape: "circle", paths: ["M32 18a14 14 0 1 1 0 28 14 14 0 0 1 0-28z"] },
  { id: "chat", category: "signs", kind: "icon", colors: SKY, ink: "#fff", shape: "circle", paths: ["M12 16h40v26H30l-12 10V42h-6z"] },
  { id: "pin", category: "signs", kind: "icon", colors: SUNSET, ink: "#fff", shape: "circle", paths: ["M32 8a14 14 0 0 1 14 14c0 12-14 30-14 30S18 34 18 22A14 14 0 0 1 32 8zm0 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12z"] },
  { id: "calendar", category: "signs", kind: "icon", colors: MINT, ink: "#fff", shape: "circle", paths: ["M14 16h36v34H14z M18 26v20h28V26z M24 32h6v6h-6z", "M20 10h4v10h-4zM40 10h4v10h-4z"] },
  // Palabras
  { id: "amen", category: "words", kind: "text", colors: VIOLET, ink: "#fff", tilt: -6 },
  { id: "hallelujah", category: "words", kind: "text", colors: GOLD, ink: "#3a2400", tilt: 4 },
  { id: "glory", category: "words", kind: "text", colors: SUNSET, ink: "#fff", tilt: -3 },
  { id: "welcome", category: "words", kind: "text", colors: CREAM, ink: "#15141E", tilt: 3 },
  { id: "hosanna", category: "words", kind: "text", colors: SKY, ink: "#fff", tilt: -4 },
  { id: "faithful", category: "words", kind: "text", colors: NIGHT, ink: "#FFE08A", tilt: 2 },
  { id: "blessings", category: "words", kind: "text", colors: MINT, ink: "#053b30", tilt: -5 },
  { id: "today", category: "signs", kind: "text", colors: SUNSET, ink: "#fff", tilt: 0 },
  { id: "new", category: "signs", kind: "text", colors: VIOLET, ink: "#fff", tilt: -8 },
  { id: "live", category: "signs", kind: "text", colors: ["#FF3B30", "#FF7A59"], ink: "#fff", tilt: 0 },
];

export const STICKER_CATEGORIES: StickerCategory[] = ["faith", "celebration", "words", "signs"];
export const STICKER_ANIMS: PlacedSticker["anim"][] = ["none", "float", "pulse", "pop", "spin", "swing"];

export function stickerDef(id: string): StickerDef | undefined {
  return STICKERS.find((s) => s.id === id);
}

/** Posición CSS (en % del lienzo) de cada celda de la grilla 3×3. */
export function stickerAnchor(pos: number): { left: string; top: string; tx: string; ty: string } {
  const col = pos % 3;
  const row = Math.floor(pos / 3);
  const xs = ["6%", "50%", "94%"];
  const ys = ["9%", "50%", "91%"];
  const ts = ["0%", "-50%", "-100%"];
  return { left: xs[col], top: ys[row], tx: ts[col], ty: ts[row] };
}
