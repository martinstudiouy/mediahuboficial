/**
 * Carga de Biblias. Los archivos JSON se cachean en memoria y, vía Service Worker,
 * en el disco del navegador: después de la primera carga funcionan sin conexión.
 */
import { normalize, toSuperscript } from "@/lib/utils";
import { bookName, type Locale } from "./books";
import type { BibleReference } from "./reference";
import { formatReference } from "./reference";

export interface BibleData {
  id: string;
  name: string;
  lang: Locale;
  license: string;
  /** books[libro][capítulo][versículo] */
  books: string[][][];
}

export interface Verse {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

const cache = new Map<string, Promise<BibleData>>();

export function loadBible(versionId: string): Promise<BibleData> {
  let p = cache.get(versionId);
  if (!p) {
    p = versionId.startsWith("imp-")
      ? import("./imported").then((m) => m.loadImportedBible(versionId))
      : fetch(`/bibles/${versionId}.json`).then((r) => {
          if (!r.ok) throw new Error(`No se pudo cargar la versión ${versionId}`);
          return r.json() as Promise<BibleData>;
        });
    p.catch(() => cache.delete(versionId));
    cache.set(versionId, p);
  }
  return p;
}

/** Olvida una versión cargada (al borrar o reemplazar una Biblia importada). */
export function forgetBible(versionId: string): void {
  cache.delete(versionId);
}

export function chapterCount(bible: BibleData, book: number): number {
  return bible.books[book]?.length ?? 0;
}

/** Devuelve los versículos de una referencia, recortando a lo que exista. */
export function getPassage(bible: BibleData, ref: BibleReference): Verse[] {
  const book = bible.books[ref.book];
  if (!book) return [];
  const out: Verse[] = [];
  const lastChapter = Math.min(ref.endChapter, book.length);
  for (let c = ref.chapter; c <= lastChapter; c++) {
    const verses = book[c - 1];
    if (!verses) continue;
    const from = c === ref.chapter && ref.verse !== null ? ref.verse : 1;
    const to = c === ref.endChapter && ref.endVerse !== null ? Math.min(ref.endVerse, verses.length) : verses.length;
    for (let v = from; v <= to; v++) out.push({ book: ref.book, chapter: c, verse: v, text: verses[v - 1] });
  }
  return out;
}

export interface SearchHit extends Verse {
  reference: string;
}

/** Búsqueda por texto: todas las palabras, sin distinguir tildes ni mayúsculas. */
export function searchText(bible: BibleData, query: string, locale: Locale = "es", limit = 100): SearchHit[] {
  const terms = normalize(query).split(/\s+/).filter((t) => t.length > 1);
  if (terms.length === 0) return [];
  const hits: SearchHit[] = [];
  for (let b = 0; b < bible.books.length; b++) {
    const chapters = bible.books[b];
    for (let c = 0; c < chapters.length; c++) {
      const verses = chapters[c];
      for (let v = 0; v < verses.length; v++) {
        const text = normalize(verses[v]);
        if (terms.every((t) => text.includes(t))) {
          hits.push({
            book: b,
            chapter: c + 1,
            verse: v + 1,
            text: verses[v],
            reference: `${bookName(b, locale)} ${c + 1}:${v + 1}`,
          });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}

export interface ScriptureSlideText {
  text: string;
  reference: string;
}

/**
 * Divide un pasaje en diapositivas con un presupuesto de caracteres.
 * Los versículos largos se cortan por oraciones; los números van en superíndice.
 */
export function splitPassage(
  verses: Verse[],
  ref: BibleReference,
  locale: Locale = "es",
  versionLabel = "",
  maxChars = 280,
): ScriptureSlideText[] {
  const pieces: Array<{ text: string; verse: Verse }> = [];
  for (const v of verses) {
    const sentences = v.text.length > maxChars ? splitSentences(v.text, maxChars) : [v.text];
    sentences.forEach((s, i) => pieces.push({ text: i === 0 ? `${toSuperscript(v.verse)} ${s}` : s, verse: v }));
  }

  const slides: ScriptureSlideText[] = [];
  let buffer: typeof pieces = [];
  const flush = () => {
    if (buffer.length === 0) return;
    const first = buffer[0].verse;
    const last = buffer[buffer.length - 1].verse;
    const sub: BibleReference = {
      book: ref.book,
      chapter: first.chapter,
      verse: first.verse,
      endChapter: last.chapter,
      endVerse: last.verse,
    };
    const label = formatReference(sub, locale) + (versionLabel ? ` · ${versionLabel}` : "");
    slides.push({ text: buffer.map((p) => p.text).join(" "), reference: label });
    buffer = [];
  };
  for (const piece of pieces) {
    const length = buffer.reduce((n, p) => n + p.text.length + 1, 0);
    if (buffer.length > 0 && length + piece.text.length > maxChars) flush();
    buffer.push(piece);
  }
  flush();
  return slides;
}

function splitSentences(text: string, maxChars: number): string[] {
  const parts = text.match(/[^.;:!?]+[.;:!?]*\s*/g) ?? [text];
  const out: string[] = [];
  let current = "";
  for (const part of parts) {
    if (current && (current + part).length > maxChars) {
      out.push(current.trim());
      current = "";
    }
    current += part;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
