/**
 * Formatos de texto: FreeShow (.show / proyecto), Holyrics (texto y JSON),
 * OpenSong (XML), ChordPro (.cho/.chordpro/.pro de texto) y RW Presenter / RW Projetor (exportación de texto).
 */
import type { SectionType, SongSection } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import { importPlainText } from "../import";
import { emptyParsed, parseLyricsText, type ParsedSong } from "../parse";
import { parseSectionHeader, SECTION_LABELS } from "../sections";
import type { LyricStyle } from "../style";

type Lang = "es" | "en" | "pt";
const defName = (lang: Lang) => (lang === "en" ? "Default" : lang === "pt" ? "Padrão" : "Predeterminado");

function typeOf(name: string): SectionType {
  return parseSectionHeader(name)?.type ?? (/^(verse|verso|estrofa)/i.test(name) ? "verse" : /^(chorus|coro|refr)/i.test(name) ? "chorus" : "other");
}

function build(sections: SongSection[], order: string[] | null, lang: Lang, meta: Partial<ParsedSong>): ParsedSong {
  return {
    ...emptyParsed(),
    ...meta,
    sections,
    arrangements: sections.length ? [{ id: uid(), name: defName(lang), order: order?.length ? order : sections.map((s) => s.id) }] : [],
  };
}

// ───────────── FreeShow ─────────────

interface FsLine {
  text?: Array<{ value?: string; style?: string }>;
}
interface FsSlide {
  group?: string | null;
  globalGroup?: string;
  items?: Array<{ lines?: FsLine[]; style?: string }>;
}
interface FsShow {
  name?: string;
  meta?: Record<string, string>;
  slides?: Record<string, FsSlide>;
  layouts?: Record<string, { name?: string; slides?: Array<{ id: string; children?: Record<string, unknown> }> }>;
}

function cssStyle(css: string | undefined): LyricStyle | undefined {
  if (!css) return undefined;
  const st: LyricStyle = {};
  const font = css.match(/font-family:\s*["']?([^;"']+)/i)?.[1]?.trim();
  if (font && !/^(CMGSans|Arial|sans-serif|serif)$/i.test(font)) st.font = font;
  if (/font-weight:\s*(bold|[6-9]00)/i.test(css)) st.bold = true;
  if (/font-style:\s*italic/i.test(css)) st.italic = true;
  if (/text-decoration:\s*underline/i.test(css)) st.underline = true;
  if (/text-transform:\s*uppercase/i.test(css)) st.uppercase = true;
  const color = css.match(/(?:^|;)\s*color:\s*(#[0-9a-f]{6})/i)?.[1];
  if (color && color.toLowerCase() !== "#ffffff") st.color = color;
  return Object.keys(st).length ? st : undefined;
}

function freeShowSong(show: FsShow, lang: Lang): ParsedSong {
  const slides = show.slides ?? {};
  const slideText = (s: FsSlide) =>
    (s.items ?? [])
      .flatMap((it) => (it.lines ?? []).map((l) => (l.text ?? []).map((t) => t.value ?? "").join("")))
      .map((l) => l.replace(/<br\s*\/?>/gi, "\n").trim())
      .filter(Boolean)
      .join("\n");

  // Cada slide "padre" (con group) es una sección; sus hijos se suman como diapositivas.
  const sections: SongSection[] = [];
  const idMap = new Map<string, string>();
  const layout = Object.values(show.layouts ?? {})[0];
  const parents = layout?.slides?.map((r) => r.id) ?? Object.keys(slides);
  const seen = new Set<string>();
  const order: string[] = [];
  let firstStyle: string | undefined;
  for (const pid of parents) {
    const p = slides[pid];
    if (!p) continue;
    if (seen.has(pid)) {
      if (idMap.has(pid)) order.push(idMap.get(pid)!);
      continue;
    }
    seen.add(pid);
    const children = (p as FsSlide & { children?: string[] }).children ?? [];
    const texts = [slideText(p), ...children.map((c) => (slides[c] ? slideText(slides[c]) : ""))].filter(Boolean);
    firstStyle ??= p.items?.[0]?.lines?.[0]?.text?.[0]?.style;
    if (!texts.length) continue;
    const name = p.group || p.globalGroup || "";
    const type = typeOf(name);
    const s: SongSection = { id: uid(), type, label: name || SECTION_LABELS[lang][type], text: texts.join("\n\n") };
    sections.push(s);
    idMap.set(pid, s.id);
    order.push(s.id);
  }
  const m = show.meta ?? {};
  return build(sections, order, lang, {
    title: m.title || show.name || "",
    author: [m.author, m.artist].filter(Boolean).join(", "),
    ccli: (m.CCLI ?? m.ccli ?? "").replace(/\D/g, ""),
    key: m.key ?? "",
    style: cssStyle(firstStyle),
  });
}

/** .show (un par [id, show]) o proyecto (.project con `shows`). */
export function importFreeShow(json: unknown, lang: Lang = "es"): ParsedSong[] {
  if (Array.isArray(json) && json.length === 2 && typeof json[1] === "object") return [freeShowSong(json[1] as FsShow, lang)];
  const o = json as { shows?: Record<string, FsShow>; slides?: unknown };
  if (o && typeof o === "object" && o.shows) return Object.values(o.shows).filter((s) => s.slides).map((s) => freeShowSong(s, lang));
  if (o && typeof o === "object" && o.slides) return [freeShowSong(o as FsShow, lang)];
  throw new Error("no es FreeShow");
}

export function looksFreeShow(json: unknown): boolean {
  if (Array.isArray(json)) return json.length === 2 && !!(json[1] as FsShow)?.slides;
  const o = json as { shows?: unknown; slides?: unknown; layouts?: unknown };
  return !!o && typeof o === "object" && (!!o.shows || (!!o.slides && !!o.layouts));
}

// ───────────── Holyrics ─────────────

type HlParagraph = { number?: number; description?: string; text?: string };
interface HlSong {
  title?: string;
  name?: string;
  artist?: string;
  author?: string;
  key?: string;
  bpm?: number | string;
  copyright?: string;
  ccli?: string;
  extras?: Record<string, string>;
  lyrics?: string | { full_text?: string; paragraphs?: HlParagraph[] };
  paragraphs?: HlParagraph[];
  slides?: Array<{ text?: string; slide_description?: string }>;
  order?: string;
}

function holyricsOne(h: HlSong, lang: Lang): ParsedSong {
  const meta: Partial<ParsedSong> = {
    title: h.title || h.name || "",
    author: [h.author, h.artist].filter(Boolean).join(", "),
    key: h.key ?? "",
    bpm: h.bpm && Number(h.bpm) > 0 ? Number(h.bpm) : null,
    ccli: (h.ccli ?? h.extras?.ccli ?? "").toString().replace(/\D/g, ""),
  };
  const paragraphs = (typeof h.lyrics === "object" ? h.lyrics?.paragraphs : undefined) ?? h.paragraphs;
  if (paragraphs?.length) {
    const sections: SongSection[] = [];
    const byNum = new Map<number, string>();
    const counters: Partial<Record<SectionType, number>> = {};
    for (const p of paragraphs) {
      const text = (p.text ?? "").replace(/\r\n?/g, "\n").trim();
      if (!text) continue;
      const type = typeOf(p.description ?? "") === "other" && !p.description ? "verse" : typeOf(p.description ?? "");
      counters[type] = (counters[type] ?? 0) + 1;
      const s: SongSection = { id: uid(), type, label: p.description || `${SECTION_LABELS[lang][type]} ${counters[type]}`, text };
      sections.push(s);
      if (p.number !== undefined) byNum.set(p.number, s.id);
    }
    const order = h.order ? h.order.split(/[,\s]+/).map((n) => byNum.get(Number(n))).filter((x): x is string => !!x) : null;
    return build(sections, order, lang, meta);
  }
  if (h.slides?.length) {
    const text = h.slides.map((s) => (s.slide_description ? `${s.slide_description}\n` : "") + (s.text ?? "")).join("\n\n");
    return { ...emptyParsed(), ...meta, ...parseLyricsText(text, lang) };
  }
  const full = typeof h.lyrics === "string" ? h.lyrics : (h.lyrics?.full_text ?? "");
  return { ...emptyParsed(), ...meta, ...parseLyricsText(full, lang) };
}

export function looksHolyrics(json: unknown): boolean {
  const arr = Array.isArray(json) ? json : [json];
  const first = arr[0] as HlSong | undefined;
  return !!first && typeof first === "object" && ("lyrics" in first || "paragraphs" in first) && ("title" in first || "name" in first);
}

export function importHolyricsJson(json: unknown, lang: Lang = "es"): ParsedSong[] {
  const arr = (Array.isArray(json) ? json : (json as { songs?: unknown[] })?.songs ?? [json]) as HlSong[];
  return arr.filter((h) => h && typeof h === "object").map((h) => holyricsOne(h, lang));
}

/** Exportación de texto de Holyrics: "Título:", "Artista:", luego la letra. */
export function importHolyricsText(text: string, lang: Lang = "es"): ParsedSong {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const meta: Record<string, string> = {};
  while (lines.length && /^(t[ií]tulo|title|artista|artist|autor|author|tom|key|tono|bpm|ccli|copyright)\s*:/i.test(lines[0])) {
    const [k, ...v] = lines.shift()!.split(":");
    meta[k.trim().toLowerCase()] = v.join(":").trim();
  }
  const parsed = importPlainText(lines.join("\n").trim(), meta["título"] ?? meta["titulo"] ?? meta.title ?? "", lang);
  return {
    ...parsed,
    title: meta["título"] ?? meta["titulo"] ?? meta.title ?? parsed.title,
    author: [meta.autor ?? meta.author, meta.artista ?? meta.artist].filter(Boolean).join(", "),
    key: meta.tom ?? meta.key ?? meta.tono ?? "",
    bpm: meta.bpm ? Number(meta.bpm) || null : null,
    ccli: (meta.ccli ?? "").replace(/\D/g, ""),
  };
}

export function looksHolyricsText(text: string): boolean {
  return /^(t[ií]tulo|title)\s*:/im.test(text.slice(0, 200)) && /^(artista|artist|autor|author)\s*:/im.test(text.slice(0, 400));
}

// ───────────── OpenSong ─────────────

export function importOpenSong(xml: string, lang: Lang = "es"): ParsedSong {
  const doc = new DOMParser().parseFromString(xml.replace(/^\uFEFF?\s*<\?xml[^>]*\?>/i, ""), "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("XML inválido");
  const root = doc.documentElement;
  if (root.tagName !== "song") throw new Error("no es OpenSong");
  const val = (tag: string) => root.getElementsByTagName(tag)[0]?.textContent?.trim() ?? "";
  const lyrics = val("lyrics");
  const sections: SongSection[] = [];
  const byCode = new Map<string, string>();
  let code = "";
  let buf: string[] = [];
  const flush = () => {
    const text = buf.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (text && code) {
      const m = code.match(/^([A-Za-z]+)(\d*)/);
      const map: Record<string, SectionType> = { v: "verse", c: "chorus", b: "bridge", p: "prechorus", i: "intro", e: "outro", t: "tag", o: "other" };
      const type = map[m?.[1]?.[0]?.toLowerCase() ?? "o"] ?? "other";
      const s: SongSection = { id: uid(), type, label: m?.[2] ? `${SECTION_LABELS[lang][type]} ${m[2]}` : SECTION_LABELS[lang][type], text };
      sections.push(s);
      byCode.set(code.toUpperCase(), s.id);
    } else if (text && !code) {
      code = "V1";
      flush();
      return;
    }
    buf = [];
  };
  for (const raw of lyrics.replace(/\r\n?/g, "\n").split("\n")) {
    const header = raw.match(/^\[([^\]]+)\]/);
    if (header) {
      flush();
      code = header[1].trim();
      continue;
    }
    if (raw.startsWith(".") || raw.startsWith(";")) continue; // acordes y comentarios
    if (raw.trim() === "||" || raw.trim() === "|") {
      buf.push("");
      continue;
    }
    buf.push(raw.replace(/^ /, "").replace(/\|\|?/g, "").replace(/_/g, "").trimEnd());
  }
  flush();
  const presentation = val("presentation");
  const order = presentation ? presentation.split(/\s+/).map((c) => byCode.get(c.toUpperCase())).filter((x): x is string => !!x) : null;
  return build(sections, order, lang, {
    title: val("title"),
    author: val("author"),
    ccli: val("ccli").replace(/\D/g, ""),
    key: val("key"),
    bpm: Number(val("tempo")) || null,
    tags: val("theme").split(/[;,]/).map((t) => t.trim()).filter(Boolean),
  });
}

export function looksOpenSong(xml: string): boolean {
  return /<song[\s>]/.test(xml) && /<lyrics>/.test(xml) && !/xmlns="http:\/\/openlyrics/.test(xml);
}

// ───────────── ChordPro ─────────────

export function importChordPro(text: string, lang: Lang = "es"): ParsedSong {
  const meta: Record<string, string> = {};
  const out: string[] = [];
  let inEnv: string | null = null;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("#")) continue;
    const dir = line.match(/^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i);
    if (dir) {
      const key = dir[1].toLowerCase();
      const value = dir[2] ?? "";
      if (["title", "t"].includes(key)) meta.title = value;
      else if (["subtitle", "st", "artist", "composer", "lyricist"].includes(key)) meta.author = meta.author ? `${meta.author}, ${value}` : value;
      else if (key === "key") meta.key = value;
      else if (key === "tempo") meta.bpm = value;
      else if (key === "ccli") meta.ccli = value;
      else if (/^(start_of_|so)(chorus|c|verse|v|bridge|b)/.test(key)) {
        const kind = key.replace(/^(start_of_|so)/, "");
        const label = value || ({ chorus: "Coro", c: "Coro", verse: "Verso", v: "Verso", bridge: "Puente", b: "Puente" } as Record<string, string>)[kind] || "Verso";
        out.push("", lang === "es" ? label : label, "");
        inEnv = kind;
      } else if (/^(end_of_|eo)/.test(key)) {
        out.push("");
        inEnv = null;
      } else if (["comment", "c", "ci", "comment_italic", "cb"].includes(key) && value && parseSectionHeader(value)) {
        out.push("", value, "");
      } else if (key === "chorus") {
        out.push("", lang === "en" ? "Chorus" : "Coro", "");
      }
      continue;
    }
    out.push(raw.replace(/\[[^\]]*\]/g, "").replace(/\s{2,}/g, " ").trim());
  }
  void inEnv;
  // Encabezados en líneas propias: el analizador de texto arma las secciones.
  const body = out.join("\n").replace(/\n{3,}/g, "\n\n");
  return {
    ...emptyParsed(),
    ...parseLyricsText(body, lang),
    title: meta.title ?? "",
    author: meta.author ?? "",
    key: meta.key ?? "",
    bpm: Number(meta.bpm) || null,
    ccli: (meta.ccli ?? "").replace(/\D/g, ""),
  };
}

export function looksChordPro(text: string): boolean {
  return /^\{\s*(title|t|start_of_chorus|soc|artist|subtitle)\s*[:}]/im.test(text) || /\[[A-G][#b]?(m|maj|sus|dim|aug)?\d*\]\S/.test(text);
}

// ───────────── RW Presenter / RW Projetor ─────────────

/**
 * Exportación de texto de RW Projetor / RW Presenter: "Título: …", "Autor: …" o
 * "Música: …" y estrofas separadas por línea en blanco (a veces "[Refrão]").
 */
export function importRwText(text: string, lang: Lang = "pt"): ParsedSong {
  return importHolyricsText(text.replace(/^(m[úu]sica|nome)\s*:/gim, "Título:").replace(/^(int[ée]rprete|cantor)\s*:/gim, "Artista:"), lang);
}
