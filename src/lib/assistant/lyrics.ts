/**
 * Armado de letras para la pantalla.
 *
 * El modelo nunca escribe la letra: recibe las líneas numeradas de una fuente (internet,
 * texto pegado o una canción guardada) y devuelve solo la estructura, con referencias a esas
 * líneas. El texto final sale siempre de la fuente, así no se inventan ni se cambian palabras.
 */
import type { SectionType, SongSection } from "@/lib/db/types";
import type { Locale } from "@/lib/i18n";
import { SECTION_LABELS } from "@/lib/songs/sections";
import { normalize } from "@/lib/utils";

/** Líneas con texto de la fuente, en orden. La línea 1 es `lines[0]`. */
export function sourceLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Listado numerado para el modelo; conserva las líneas en blanco como separador de bloques. */
export function numberedText(text: string): string {
  let n = 0;
  let gap = false;
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) {
      gap = out.length > 0;
      continue;
    }
    if (gap) out.push("");
    gap = false;
    out.push(`${++n}| ${line}`);
  }
  return out.join("\n");
}

export interface SectionInput {
  id: string;
  type: SectionType;
  label?: string;
  /** Diapositivas; cada una es una lista de renglones: "5", "5:1-4" (palabras 1 a 4) o "5+6" (dos líneas juntas). */
  slides: string[][];
}

export interface FixInput {
  line: number;
  from: string;
  to: string;
}

export interface BuildInput {
  sections: SectionInput[];
  order: string[];
  fixes?: FixInput[];
}

export interface BuiltSong {
  sections: SongSection[];
  /** Orden de reproducción con los ids definitivos de las secciones. */
  order: string[];
  slideCount: number;
  /** Líneas de la fuente que no quedaron en ninguna diapositiva (ni repetidas en otra). */
  unused: number[];
  /** Renglones demasiado largos para leerse bien de lejos. */
  long: string[];
}

export class LyricsError extends Error {}

export const MAX_LINES_PER_SLIDE = 6;
export const LONG_LINE = 42;

const FIX_LIMIT = 40;

function applyFixes(lines: string[], fixes: FixInput[] = []): string[] {
  const out = [...lines];
  for (const f of fixes) {
    const cur = out[f.line - 1];
    if (cur === undefined) throw new LyricsError(`La corrección apunta a la línea ${f.line}, que no existe.`);
    // Las correcciones son de ortografía o tipeo, no una vía para reescribir la letra.
    if (!f.from.trim() || f.from.length > FIX_LIMIT || f.to.length > FIX_LIMIT) throw new LyricsError(`La corrección de la línea ${f.line} es demasiado larga: corregí solo la palabra.`);
    if (!cur.includes(f.from)) throw new LyricsError(`La línea ${f.line} no contiene "${f.from}".`);
    out[f.line - 1] = cur.replace(f.from, f.to);
  }
  return out;
}

const PROPER = ["Dios", "Señor", "Jesús", "Jesucristo", "Cristo", "Jehová", "Yahvé", "Emanuel", "Mesías", "Espíritu", "Santo", "Rey", "Salvador", "Cordero", "Padre", "Hijo", "God", "Lord", "Jesus", "Christ", "Jehovah", "Holy", "Spirit", "King", "Savior", "Deus", "Senhor", "Cristo", "Rei"];

/** Una letra entera en mayúsculas se lee peor: pasa a minúsculas y conserva los nombres de Dios. */
function unshout(lines: string[]): string[] {
  const letters = lines.join("").replace(/[^\p{L}]/gu, "");
  if (letters.length < 20 || letters !== letters.toUpperCase()) return lines;
  const proper = new Map(PROPER.map((w) => [w.toLowerCase(), w]));
  return lines.map((l) => l.toLowerCase().replace(/\p{L}+/gu, (w) => proper.get(w) ?? w));
}

/** Limpieza pareja para pantalla: sin viñetas ni coma o punto al final, y con mayúscula inicial. */
export function tidyLine(line: string, capital = true): string {
  let l = line.replace(/^[-–—•*]+\s+/, "").replace(/\s+([,.;:!?])/g, "$1").trim();
  if (!/\.\.\.$|…$/.test(l)) l = l.replace(/[,;.]+$/, "");
  if (!capital) return l;
  return l.replace(/^([¡¿"“'(]*)(\p{Ll})/u, (_, pre: string, c: string) => pre + c.toUpperCase());
}

const PART = /^(\d+)(?::(\d+)(?:-(\d+))?)?$/;

/** Palabras ya usadas de cada línea: sirve para avisar lo que quedó afuera. */
type Used = Map<number, Set<number>>;

function renderPart(part: string, lines: string[], used: Used): { text: string; from: number } {
  const m = part.trim().match(PART);
  if (!m) throw new LyricsError(`"${part}" no es una referencia válida. Usá "5", "5:1-4" o "5+6".`);
  const n = Number(m[1]);
  const line = lines[n - 1];
  if (line === undefined) throw new LyricsError(`La línea ${n} no existe: la fuente tiene ${lines.length}.`);
  const words = line.split(" ");
  const from = Number(m[2] ?? 1);
  const to = m[2] ? Math.min(Number(m[3] ?? m[2]), words.length) : words.length;
  if (from < 1 || from > words.length || to < from) throw new LyricsError(`La línea ${n} tiene ${words.length} palabras: "${part}" queda afuera.`);
  const seen = used.get(n) ?? new Set<number>();
  for (let i = from; i <= to; i++) seen.add(i);
  used.set(n, seen);
  return { text: words.slice(from - 1, to).join(" "), from };
}

/** Un renglón: solo lleva mayúscula inicial si empieza donde empieza una línea de la fuente. */
function renderRow(spec: string, lines: string[], used: Used): string {
  const parts = spec.split("+").map((p) => renderPart(p, lines, used));
  return tidyLine(parts.map((p) => p.text).join(" "), parts[0].from === 1);
}

/** Arma las secciones con el texto de la fuente. `keep` conserva id y estilo de secciones que ya existían. */
export function buildSong(source: string[], input: BuildInput, locale: Locale, newId: () => string, keep: Map<string, SongSection> = new Map()): BuiltSong {
  if (source.length === 0) throw new LyricsError("La fuente no tiene letra.");
  const lines = unshout(applyFixes(source, input.fixes));
  const used: Used = new Map();
  const long: string[] = [];
  const ids = new Map<string, string>();
  const counters: Partial<Record<SectionType, number>> = {};
  const totals: Partial<Record<SectionType, number>> = {};
  for (const s of input.sections) totals[s.type] = (totals[s.type] ?? 0) + 1;

  let slideCount = 0;
  const sections = input.sections.map((s): SongSection => {
    if (ids.has(s.id)) throw new LyricsError(`Hay dos secciones con el id "${s.id}".`);
    const slides = s.slides.filter((sl) => sl.length > 0);
    if (slides.length === 0) throw new LyricsError(`La sección "${s.id}" no tiene diapositivas.`);
    let tallest = 0;
    const text = slides
      .map((slide) => {
        if (slide.length > MAX_LINES_PER_SLIDE) throw new LyricsError(`La sección "${s.id}" tiene una diapositiva de ${slide.length} renglones; el máximo es ${MAX_LINES_PER_SLIDE}.`);
        tallest = Math.max(tallest, slide.length);
        return slide
          .map((spec) => {
            const row = renderRow(spec, lines, used);
            if (row.length > LONG_LINE) long.push(row);
            return row;
          })
          .join("\n");
      })
      .join("\n\n");
    slideCount += slides.length;
    const n = (counters[s.type] = (counters[s.type] ?? 0) + 1);
    const base = SECTION_LABELS[locale][s.type];
    const label = s.label?.trim() || (s.type === "verse" || (totals[s.type] ?? 0) > 1 ? `${base} ${n}` : base);
    const old = keep.get(s.id);
    const id = old?.id ?? newId();
    ids.set(s.id, id);
    // Los cortes ya vienen decididos: el tope de renglones de la sección evita que la preferencia general los parta.
    return { id, type: s.type, label, text, lines_per_slide: tallest, ...(old?.style ? { style: old.style } : {}) };
  });

  const order = (input.order.length ? input.order : input.sections.map((s) => s.id)).map((ref) => {
    const id = ids.get(ref);
    if (!id) throw new LyricsError(`El orden nombra "${ref}", que no está entre las secciones.`);
    return id;
  });

  // Una línea cuenta como usada si están todas sus palabras, o si repite otra que sí está.
  const whole = lines.map((l, i) => used.get(i + 1)?.size === l.split(" ").length);
  const bare = (l: string) => normalize(tidyLine(l));
  const seen = new Set(lines.filter((_, i) => whole[i]).map(bare));
  const unused = lines.flatMap((l, i) => (whole[i] || (!used.has(i + 1) && seen.has(bare(l))) ? [] : [i + 1]));
  return { sections, order, slideCount, unused, long };
}
