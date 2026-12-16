/**
 * Plantillas de letras: estilos listos (LyricStyle) que se aplican a una canción
 * entera, a una sección o a una diapositiva. Solo traen lo que cambian.
 */
import type { LyricStyle } from "@/lib/songs/style";

export interface LyricTemplate {
  id: string;
  style: LyricStyle;
}

export const LYRIC_TEMPLATES: LyricTemplate[] = [
  { id: "classic", style: { font: "Open Sans", bold: true, shadow: 1.5, position: "center", align: "center", uppercase: false } },
  { id: "modernCaps", style: { font: "Montserrat", bold: true, uppercase: true, letterSpacing: 0.06, shadow: 1, size: 0.9, position: "center" } },
  { id: "lowerThird", style: { font: "Inter", bold: true, size: 0.62, position: "bottom", background: "#0b0a10cc", shadow: 0, align: "center" } },
  { id: "outline", style: { font: "Anton", uppercase: true, outline: 0.5, outlineColor: "#000000", shadow: 0, size: 1.05 } },
  { id: "elegant", style: { font: "Playfair Display", italic: true, bold: false, size: 1.05, shadow: 1, lineHeight: 1.25 } },
  { id: "minimalLeft", style: { font: "Inter", bold: false, align: "left", position: "bottom", size: 0.7, shadow: 0.5, offsetX: 2 } },
  { id: "neon", style: { font: "Raleway", bold: true, uppercase: true, color: "#e8e0ff", shadow: 3, letterSpacing: 0.12, size: 0.85 } },
  { id: "subtitle", style: { font: "Roboto", bold: false, size: 0.5, position: "bottom", background: "#000000b3", shadow: 0, align: "center" } },
  { id: "warmSerif", style: { font: "Lora", bold: true, color: "#fff4dc", shadow: 2, size: 1 } },
  { id: "bigBold", style: { font: "Bebas Neue", uppercase: true, size: 1.35, lineHeight: 1, shadow: 2 } },
  { id: "cardTop", style: { font: "Open Sans", bold: true, size: 0.6, position: "top", background: "#6e4bffd9", shadow: 0 } },
  { id: "softGlow", style: { font: "Nunito", bold: true, color: "#ffffff", shadow: 2.5, size: 0.95 } },
];

export function lyricTemplate(id: string): LyricTemplate | undefined {
  return LYRIC_TEMPLATES.find((t) => t.id === id);
}
