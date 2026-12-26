/** Cortes propios de un pasaje: dónde empieza cada diapositiva y cada renglón. */
import { toSuperscript } from "@/lib/utils";
import type { ScriptureSlideText, Verse } from "./data";
import { formatReference, type BibleReference } from "./reference";
import type { Locale } from "./books";

export interface PassageBreak {
  /** Capítulo, versículo y palabra (desde 0) donde empieza el tramo. */
  c: number;
  v: number;
  w: number;
  kind: "slide" | "line";
}

export interface PassageSlide extends Omit<ScriptureSlideText, "text"> {
  lines: string[];
}

/** Divide el pasaje exactamente en los cortes pedidos. Los números de versículo van en superíndice. */
export function splitPassageAt(verses: Verse[], ref: BibleReference, locale: Locale, versionLabel: string, breaks: PassageBreak[]): PassageSlide[] {
  const at = new Map<string, PassageBreak["kind"]>();
  // Si coinciden un corte de renglón y uno de diapositiva, gana el de diapositiva.
  for (const b of breaks) {
    const key = `${b.c}:${b.v}:${b.w}`;
    if (at.get(key) !== "slide") at.set(key, b.kind);
  }
  const slides: Array<{ lines: string[][]; first: Verse; last: Verse }> = [];
  for (const verse of verses) {
    verse.text.split(/\s+/).filter(Boolean).forEach((word, i) => {
      const kind = at.get(`${verse.chapter}:${verse.verse}:${i}`);
      let slide = slides[slides.length - 1];
      if (!slide || kind === "slide") {
        slide = { lines: [[]], first: verse, last: verse };
        slides.push(slide);
      } else if (kind === "line") slide.lines.push([]);
      slide.last = verse;
      slide.lines[slide.lines.length - 1].push(i === 0 ? `${toSuperscript(verse.verse)} ${word}` : word);
    });
  }
  return slides.map((s) => ({
    lines: s.lines.filter((l) => l.length).map((l) => l.join(" ")),
    reference:
      formatReference({ book: ref.book, chapter: s.first.chapter, verse: s.first.verse, endChapter: s.last.chapter, endVerse: s.last.verse }, locale) +
      (versionLabel ? ` · ${versionLabel}` : ""),
  }));
}
