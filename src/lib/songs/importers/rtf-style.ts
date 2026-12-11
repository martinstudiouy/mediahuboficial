import type { LyricStyle } from "../style";

/** Estilo aproximado del primer texto RTF: tipografía, negrita, cursiva, mayúsculas y color. */
export function rtfStyle(rtf: string): LyricStyle | undefined {
  const style: LyricStyle = {};
  const font = rtf.match(/\\fonttbl[^;]*?\\f0[^ ;]*\s([^;}]+);/)?.[1]?.trim() ?? rtf.match(/\{\\f\d+[^ ]*\s([^;}]+);/)?.[1]?.trim();
  if (font && !/^(Helvetica|Arial|Times|Lucida|\.?SF|System)/i.test(font)) style.font = font.replace(/-(Bold|Regular|Italic|Medium|Black|Light)$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2");
  const body = rtf.replace(/\{\\(fonttbl|colortbl|\*\\expandedcolortbl)[^}]*(\{[^}]*\}[^}]*)*\}/g, "");
  if (/\\b(?![a-z0-9-])/.test(body) && !/\\b0/.test(body)) style.bold = true;
  if (/\\i(?![a-z0-9-])/.test(body) && !/\\i0/.test(body)) style.italic = true;
  if (/\\caps(?![a-z0-9])/.test(body)) style.uppercase = true;
  const ct = rtf.match(/\\colortbl;\\red(\d+)\\green(\d+)\\blue(\d+);/);
  if (ct) {
    const hex = "#" + [ct[1], ct[2], ct[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    if (hex !== "#ffffff" && hex !== "#000000") style.color = hex;
  }
  return Object.keys(style).length ? style : undefined;
}
