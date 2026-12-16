import { normalize } from "@/lib/utils";
import { BOOKS, bookName, type Locale } from "./books";

export interface BibleReference {
  book: number;
  chapter: number;
  verse: number | null;
  endChapter: number;
  endVerse: number | null;
}

const key = (s: string) => normalize(s).replace(/[\s.]/g, "");

/**
 * Índice de abreviaturas y nombres completos → libro. Las abreviaturas explícitas
 * tienen prioridad (p. ej. "Jo" = João, aunque "Jó" sea Job en portugués).
 */
const EXACT = new Map<string, number>();
for (const pass of ["aliases", "names"] as const) {
  for (const book of BOOKS) {
    const names = pass === "aliases" ? book.aliases : [book.es, book.en, book.pt];
    for (const name of names) {
      const k = key(name);
      if (!EXACT.has(k)) EXACT.set(k, book.index);
    }
  }
}

const LOCALE_ORDER: Record<Locale, Locale[]> = { es: ["es", "en", "pt"], en: ["en", "es", "pt"], pt: ["pt", "es", "en"] };

export function findBook(input: string, locale: Locale = "es"): number | null {
  const k = key(input);
  if (!k) return null;
  const exact = EXACT.get(k);
  if (exact !== undefined) return exact;
  // Prefijo único, priorizando el idioma de la interfaz.
  for (const lang of LOCALE_ORDER[locale]) {
    const matches = BOOKS.filter((b) => key(b[lang]).startsWith(k));
    if (matches.length === 1) return matches[0].index;
    if (matches.length > 1 && k.length >= 3) return matches[0].index;
  }
  return null;
}

const REF_RE =
  /^\s*((?:[1-3]\s*)?[a-zA-ZÀ-ÿ][a-zA-ZÀ-ÿ.]*(?:\s+(?:de\s+|of\s+|dos\s+)?[a-zA-ZÀ-ÿ][a-zA-ZÀ-ÿ.]*)*)\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3}))?(?:\s*[-–—]\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?)?\s*$/;

/**
 * Interpreta referencias como "Jn 3:16-18", "Juan 3", "1 Co 13:4-7", "Sal 23-24", "Gn 1:31-2:3".
 */
/**
 * Lleva a la forma "Libro cap:vers-vers" lo que la gente escribe de verdad:
 * "juan 3 16", "jn3 16", "Juan 3.16", "1ra de Juan 1 9", "primera corintios 13 4 al 7",
 * "Juan capítulo 3 versículo 16", "San Juan 3:16", "Salmo 23 v 1".
 */
export function tidyReference(input: string): string {
  let s = input
    .replace(/[\u00a0\s]+/g, " ")
    .replace(/[;,.!?)]+\s*$/, "")
    .trim();
  // Ordinales al principio: 1ra / 1era / 1a / 1º / primera / I / 2da / segunda / II / 3ra / tercera / III
  s = s
    .replace(/^(?:1\s*(?:ra|era|er|a|o|º|ª|st)|primer[ao]?|first|i)\s+(?:de\s+|del\s+|of\s+)?/i, "1 ")
    .replace(/^(?:2\s*(?:da|do|a|o|º|ª|nd)|segund[ao]|second|ii)\s+(?:de\s+|del\s+|of\s+)?/i, "2 ")
    .replace(/^(?:3\s*(?:ra|era|er|a|o|º|ª|rd)|tercer[ao]?|third|iii)\s+(?:de\s+|del\s+|of\s+)?/i, "3 ")
    .replace(/^([1-3])\s*(?:de|del|of)\s+/i, "$1 ");
  // "San Juan", "Evangelio de/según Juan", "el libro de", "Book of"
  s = s.replace(/^(?:(?:el\s+)?evangelio\s+(?:de|seg[uú]n)\s+|(?:el\s+)?libro\s+de\s+|book\s+of\s+|san\s+|s\.\s*|st\.?\s+|são\s+)/i, "");
  // Palabras de capítulo y versículo
  s = s
    .replace(/\s*\b(?:cap[ií]tulos?|caps?\.?|chapters?|ch\.?)\s*/gi, " ")
    .replace(/\s*\b(?:vers[ií]culos?|vers[ií]c\.?|verses?|vv?\.?|vs\.?)\s*(?=\d)/gi, ":")
    .replace(/(\d)\s+(?:al|a|hasta|to|até|ao)\s+(\d)/gi, "$1-$2")
    .replace(/(\d)\s*y\s*(\d)/gi, "$1-$2");
  // "3 16" → "3:16" y "3 16 18" → "3:16-18" (solo números sueltos al final)
  s = s.replace(/(\d{1,3})\s+(\d{1,3})\s*[-–—]\s*(\d{1,3})\s*$/, "$1:$2-$3").replace(/(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*$/, "$1:$2-$3").replace(/(\d{1,3})\s+(\d{1,3})\s*$/, "$1:$2");
  s = s.replace(/(\d{1,3})\s*:\s*:\s*/, "$1:").replace(/\s+:/g, ":").replace(/:\s+/g, ":");
  return s.trim();
}

export function parseReference(input: string, locale: Locale = "es"): BibleReference | null {
  return parseStrict(input, locale) ?? parseStrict(tidyReference(input), locale);
}

function parseStrict(input: string, locale: Locale): BibleReference | null {
  const m = input.match(REF_RE);
  if (!m) return null;
  const book = findBook(m[1], locale);
  if (book === null) return null;
  const chapter = Number(m[2]);
  const verse = m[3] ? Number(m[3]) : null;
  const rangeA = m[4] ? Number(m[4]) : null;
  const rangeB = m[5] ? Number(m[5]) : null;

  if (chapter < 1) return null;
  if (verse === null) {
    // "Sal 23" o "Sal 23-24" (capítulos completos)
    const endChapter = rangeA ?? chapter;
    if (endChapter < chapter) return null;
    return { book, chapter, verse: null, endChapter, endVerse: null };
  }
  if (rangeA === null) return { book, chapter, verse, endChapter: chapter, endVerse: verse };
  if (rangeB !== null) {
    // "Gn 1:31-2:3"
    if (rangeA < chapter) return null;
    return { book, chapter, verse, endChapter: rangeA, endVerse: rangeB };
  }
  if (rangeA < verse) return null;
  return { book, chapter, verse, endChapter: chapter, endVerse: rangeA };
}

export function formatReference(ref: BibleReference, locale: Locale = "es"): string {
  const name = bookName(ref.book, locale);
  if (ref.verse === null) {
    return ref.endChapter !== ref.chapter ? `${name} ${ref.chapter}-${ref.endChapter}` : `${name} ${ref.chapter}`;
  }
  if (ref.endChapter !== ref.chapter) return `${name} ${ref.chapter}:${ref.verse}-${ref.endChapter}:${ref.endVerse}`;
  if (ref.endVerse !== null && ref.endVerse !== ref.verse) return `${name} ${ref.chapter}:${ref.verse}-${ref.endVerse}`;
  return `${name} ${ref.chapter}:${ref.verse}`;
}
