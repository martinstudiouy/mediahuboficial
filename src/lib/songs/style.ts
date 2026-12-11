/**
 * Estilos de letra en capas: kit de marca → canción → sección → diapositiva.
 * Cada capa guarda solo lo que cambia; la más específica gana.
 */
import type { CSSProperties } from "react";
import type { Song, SongSection } from "@/lib/db/types";
import { fontCss } from "@/lib/fonts/google";

export interface LyricStyle {
  /** Familia de Google Fonts (o del sistema). */
  font?: string;
  /** Multiplica el tamaño automático (0,5 a 2). */
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  lineHeight?: number;
  /** Espaciado entre letras en em (−0,05 a 0,4). */
  letterSpacing?: number;
  align?: "left" | "center" | "right";
  color?: string;
  /** Contorno en % de la altura (0 = sin contorno). */
  outline?: number;
  outlineColor?: string;
  /** Intensidad de sombra 0 a 3. */
  shadow?: number;
  /** Fondo detrás del texto (#rrggbbaa); vacío = sin fondo. */
  background?: string;
  position?: "top" | "center" | "bottom";
  /** Corrimiento del bloque de texto en % del ancho/alto (−40 a 40). */
  offsetX?: number;
  offsetY?: number;
}

export type StyleScope = "song" | "section" | "slide";

export const STYLE_KEYS: Array<keyof LyricStyle> = [
  "font", "size", "bold", "italic", "underline", "uppercase", "lineHeight", "letterSpacing", "align", "color",
  "outline", "outlineColor", "shadow", "background", "position", "offsetX", "offsetY",
];

/** Quita claves vacías; devuelve undefined si no queda nada. */
export function cleanStyle(s: LyricStyle | undefined | null): LyricStyle | undefined {
  if (!s) return undefined;
  const out: LyricStyle = {};
  for (const k of STYLE_KEYS) {
    const v = s[k];
    if (v === undefined || v === null || v === "") continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function mergeStyles(...layers: Array<LyricStyle | undefined | null>): LyricStyle | undefined {
  let out: LyricStyle = {};
  for (const l of layers) if (l) out = { ...out, ...cleanStyle(l) };
  return cleanStyle(out);
}

/** Estilo efectivo de la diapositiva `index` (dentro de su sección). */
export function slideStyle(song: Pick<Song, "style">, section: SongSection, index: number): LyricStyle | undefined {
  return mergeStyles(song.style, section.style, section.slide_styles?.[String(index)]);
}

/** Aplica el estilo sobre el CSS que ya calculó el kit de marca. */
export function applyLyricStyle(base: CSSProperties, s: LyricStyle | undefined, baseSizeCqh: number): CSSProperties {
  if (!s) return base;
  const out: CSSProperties = { ...base };
  if (s.font) out.fontFamily = fontCss(s.font);
  if (s.size) out.fontSize = `${baseSizeCqh * s.size}cqh`;
  if (s.bold !== undefined) out.fontWeight = s.bold ? 800 : 400;
  if (s.italic !== undefined) out.fontStyle = s.italic ? "italic" : "normal";
  if (s.underline !== undefined) out.textDecoration = s.underline ? "underline" : "none";
  if (s.underline) out.textUnderlineOffset = "0.12em";
  if (s.uppercase !== undefined) out.textTransform = s.uppercase ? "uppercase" : "none";
  if (s.lineHeight) out.lineHeight = s.lineHeight;
  if (s.letterSpacing !== undefined) out.letterSpacing = `${s.letterSpacing}em`;
  if (s.align) out.textAlign = s.align;
  if (s.color) out.color = s.color;
  if (s.outline !== undefined) {
    out.WebkitTextStroke = s.outline > 0 ? `${s.outline}cqh ${s.outlineColor ?? "#000"}` : undefined;
    out.paintOrder = s.outline > 0 ? "stroke fill" : undefined;
  }
  if (s.shadow !== undefined) {
    out.textShadow = s.shadow > 0 ? `0 ${0.2 * s.shadow}cqh ${0.9 * s.shadow}cqh rgba(0,0,0,${Math.min(0.35 + 0.2 * s.shadow, 0.95)})` : "none";
  }
  return out;
}

/** Estilo de cada línea cuando hay fondo detrás del texto. */
export function lineBackground(s: LyricStyle | undefined): CSSProperties | undefined {
  if (!s?.background) return undefined;
  const align = s.align ?? "center";
  return {
    background: s.background,
    display: "table",
    padding: "0.08em 0.4em",
    borderRadius: "0.18em",
    marginLeft: align === "left" ? 0 : "auto",
    marginRight: align === "right" ? 0 : "auto",
    marginBottom: "0.12em",
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
  };
}

/** Divide una diapositiva de la sección: inserta una línea en blanco después de `afterLine` (índice global de línea). */
export function splitSectionAt(text: string, chunkLines: string[], at: number): string {
  // Ubica las líneas del fragmento dentro del texto (primera coincidencia del bloque).
  const lines = text.split("\n");
  const first = chunkLines[0];
  const start = lines.findIndex((l, i) => l.trim() === first && chunkLines.every((c, k) => (lines[i + k] ?? "").trim() === c));
  if (start < 0 || at <= 0 || at >= chunkLines.length) return text;
  lines.splice(start + at, 0, "");
  return lines.join("\n");
}

/** Une dos diapositivas consecutivas de la misma sección quitando la línea en blanco entre ellas. */
export function mergeSectionAt(text: string, firstChunk: string[], secondChunk: string[]): { text: string; merged: boolean } {
  const lines = text.split("\n");
  const last = firstChunk[firstChunk.length - 1];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== last) continue;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === "") j++;
    if (j > i + 1 && (lines[j] ?? "").trim() === secondChunk[0]) {
      lines.splice(i + 1, j - i - 1);
      return { text: lines.join("\n"), merged: true };
    }
  }
  return { text, merged: false };
}

/** Reemplaza las líneas de un fragmento por otras (edición directa sobre la diapositiva). */
export function replaceChunk(text: string, chunkLines: string[], next: string[]): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l, i) => l.trim() === chunkLines[0] && chunkLines.every((c, k) => (lines[i + k] ?? "").trim() === c));
  if (start < 0) return text;
  lines.splice(start, chunkLines.length, ...next);
  return lines.join("\n");
}
