/**
 * Kit de marca: un registro por espacio (id = id del espacio) con paleta, tipografías,
 * logos y estilos de texto. Son variables que usa el renderizador: cambiar el kit
 * cambia todo lo proyectado, también lo ya creado.
 */
import { DEFAULT_TRANSITION, mergeTransition, type TransitionSpec } from "@/lib/live/transitions";

export const TEXT_ROLES = ["lyrics", "scripture", "reference", "title", "announcement"] as const;
export type TextRole = (typeof TEXT_ROLES)[number];

export interface TextStyle {
  /** Tipografía del kit que usa: la de títulos o la de texto. */
  font: "heading" | "body";
  /** Multiplica el tamaño automático (0,6 a 1,6). */
  scale: number;
  weight: 400 | 500 | 600 | 700 | 800 | 900;
  uppercase: boolean;
  shadow: boolean;
  outline: boolean;
  lineHeight: number;
  position: "top" | "center" | "bottom";
  align: "left" | "center";
  /** "text" = color de texto del kit; "primary"/"secondary"/"accent:N" = paleta; o un #hex. */
  color: string;
  /** Margen de seguridad en % de la pantalla (0 a 20). */
  margin: number;
}

export interface FontRef {
  family: string;
  /** google = catálogo curado (se guarda en el equipo al usarse); file = woff2 subido; system = del sistema. */
  source: "google" | "file" | "system";
  /** Archivo subido (id en la biblioteca de medios). */
  media_id?: string;
}

export interface BrandPalette {
  primary: string;
  secondary: string;
  accents: string[];
  /** Fondo por defecto cuando no hay fondo en vivo. */
  background: string;
  /** Color del texto por defecto. */
  text: string;
}

export interface BrandLogos {
  light?: string | null;
  dark?: string | null;
  watermark?: string | null;
}

export interface BrandKitData {
  palette: BrandPalette;
  fonts: { heading: FontRef; body: FontRef };
  logos: BrandLogos;
  styles: Record<TextRole, TextStyle>;
  transition: TransitionSpec;
  /** Datos de la iglesia: licencia CCLI (la responsabilidad de la licencia es de la iglesia). */
  church: ChurchInfo;
}

export interface ChurchInfo {
  /** Número de licencia CCLI de la iglesia (CCLI Copyright License / Streaming). */
  ccliLicense: string;
  /** Mostrarla en la última diapositiva de cada canción. */
  showLicense: boolean;
}

/** Catálogo curado de Google Fonts (licencia OFL), probado para proyección. */
export const GOOGLE_FONTS: Array<{ family: string; kind: "sans" | "serif" | "display"; weights: number[] }> = [
  { family: "Inter", kind: "sans", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Montserrat", kind: "sans", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Poppins", kind: "sans", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Lato", kind: "sans", weights: [400, 700, 900] },
  { family: "Open Sans", kind: "sans", weights: [400, 500, 600, 700, 800] },
  { family: "Nunito", kind: "sans", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Raleway", kind: "sans", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Oswald", kind: "display", weights: [400, 500, 600, 700] },
  { family: "Bebas Neue", kind: "display", weights: [400] },
  { family: "Anton", kind: "display", weights: [400] },
  { family: "Playfair Display", kind: "serif", weights: [400, 500, 600, 700, 800, 900] },
  { family: "Lora", kind: "serif", weights: [400, 500, 600, 700] },
  { family: "Merriweather", kind: "serif", weights: [400, 700, 900] },
  { family: "Cormorant Garamond", kind: "serif", weights: [400, 500, 600, 700] },
  { family: "DM Serif Display", kind: "serif", weights: [400] },
];

const base = (o: Partial<TextStyle>): TextStyle => ({
  font: "body",
  scale: 1,
  weight: 600,
  uppercase: false,
  shadow: true,
  outline: false,
  lineHeight: 1.22,
  position: "center",
  align: "center",
  color: "text",
  margin: 7,
  ...o,
});

export const DEFAULT_KIT: BrandKitData = {
  palette: { primary: "#6e4bff", secondary: "#ff7a59", accents: ["#a996ff", "#30d158"], background: "#000000", text: "#ffffff" },
  fonts: { heading: { family: "Inter", source: "google" }, body: { family: "Inter", source: "google" } },
  logos: { light: null, dark: null, watermark: null },
  styles: {
    lyrics: base({}),
    scripture: base({ weight: 500, lineHeight: 1.35 }),
    reference: base({ scale: 1, weight: 500, uppercase: true, shadow: false, lineHeight: 1.2, position: "bottom", margin: 4 }),
    title: base({ font: "heading", weight: 700, lineHeight: 1.05 }),
    announcement: base({ font: "heading", weight: 700, lineHeight: 0.95 }),
  },
  transition: DEFAULT_TRANSITION,
  church: { ccliLicense: "", showLicense: true },
};

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);

function normStyle(s: Partial<TextStyle> | undefined, d: TextStyle): TextStyle {
  const x = s ?? {};
  const weights = [400, 500, 600, 700, 800, 900];
  return {
    font: x.font === "heading" || x.font === "body" ? x.font : d.font,
    scale: clamp(x.scale, 0.6, 1.6, d.scale),
    weight: (weights.includes(x.weight as number) ? x.weight : d.weight) as TextStyle["weight"],
    uppercase: bool(x.uppercase, d.uppercase),
    shadow: bool(x.shadow, d.shadow),
    outline: bool(x.outline, d.outline),
    lineHeight: clamp(x.lineHeight, 0.8, 2, d.lineHeight),
    position: x.position === "top" || x.position === "bottom" || x.position === "center" ? x.position : d.position,
    align: x.align === "left" || x.align === "center" ? x.align : d.align,
    color: typeof x.color === "string" && (HEX.test(x.color) || /^(text|primary|secondary|accent:[0-5])$/.test(x.color)) ? x.color : d.color,
    margin: clamp(x.margin, 0, 20, d.margin),
  };
}

function normFont(f: Partial<FontRef> | undefined, d: FontRef): FontRef {
  if (!f || typeof f.family !== "string" || !f.family.trim()) return d;
  const source = f.source === "file" || f.source === "system" || f.source === "google" ? f.source : "google";
  if (source === "google" && !GOOGLE_FONTS.some((g) => g.family === f.family)) return d;
  return { family: f.family.slice(0, 80), source, ...(source === "file" && f.media_id ? { media_id: f.media_id } : {}) };
}

/** Completa y valida un kit que viene de la base o de otro equipo: nunca rompe la salida. */
export function normalizeKit(raw: Partial<BrandKitData> | null | undefined): BrandKitData {
  const k = raw ?? {};
  const p: Partial<BrandPalette> = k.palette ?? {};
  const d = DEFAULT_KIT;
  return {
    palette: {
      primary: hex(p.primary, d.palette.primary),
      secondary: hex(p.secondary, d.palette.secondary),
      accents: Array.isArray(p.accents) ? p.accents.filter((c) => HEX.test(c)).slice(0, 6).map((c) => c.toLowerCase()) : d.palette.accents,
      background: hex(p.background, d.palette.background),
      text: hex(p.text, d.palette.text),
    },
    fonts: { heading: normFont(k.fonts?.heading, d.fonts.heading), body: normFont(k.fonts?.body, d.fonts.body) },
    logos: {
      light: typeof k.logos?.light === "string" ? k.logos.light : null,
      dark: typeof k.logos?.dark === "string" ? k.logos.dark : null,
      watermark: typeof k.logos?.watermark === "string" ? k.logos.watermark : null,
    },
    styles: Object.fromEntries(TEXT_ROLES.map((r) => [r, normStyle(k.styles?.[r], d.styles[r])])) as Record<TextRole, TextStyle>,
    transition: mergeTransition(k.transition),
    church: {
      ccliLicense: typeof k.church?.ccliLicense === "string" ? k.church.ccliLicense.replace(/[^\d]/g, "").slice(0, 12) : "",
      showLicense: k.church?.showLicense !== false,
    },
  };
}

/** Color final de un estilo según la paleta. */
export function resolveColor(color: string, palette: BrandPalette): string {
  if (HEX.test(color)) return color;
  if (color === "primary") return palette.primary;
  if (color === "secondary") return palette.secondary;
  const m = /^accent:(\d)$/.exec(color);
  if (m) return palette.accents[Number(m[1])] ?? palette.text;
  return palette.text;
}

/** Nombre CSS de una tipografía, con respaldo del sistema. */
export function fontStack(f: FontRef): string {
  const kind = GOOGLE_FONTS.find((g) => g.family === f.family)?.kind;
  const fallback = kind === "serif" ? "Georgia, serif" : "system-ui, sans-serif";
  const family = f.source === "file" ? `mh-${f.media_id ?? f.family}` : f.family;
  return `"${family}", ${fallback}`;
}

/** URL de Google Fonts (CSS2) para cargar las familias del kit. */
export function googleFontsHref(fonts: FontRef[]): string | null {
  const fams = [...new Set(fonts.filter((f) => f.source === "google").map((f) => f.family))];
  if (fams.length === 0) return null;
  const q = fams
    .map((family) => {
      const w = GOOGLE_FONTS.find((g) => g.family === family)?.weights ?? [400, 700];
      return `family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${w.join(";")}`;
    })
    .join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}
