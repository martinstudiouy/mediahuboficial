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
export function parseReference(input: string, locale: Locale = "es"): BibleReference | null {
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
