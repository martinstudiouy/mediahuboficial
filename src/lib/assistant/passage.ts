/**
 * Cortes de un pasaje decididos por frase. El modelo señala dónde empieza cada diapositiva o
 * renglón copiando las primeras palabras; acá se ubican en el texto real de la Biblia. El texto
 * que se proyecta sale siempre de la versión instalada.
 */
import type { Verse } from "@/lib/bible/data";
import type { PassageBreak } from "@/lib/bible/breaks";
import { normalize } from "@/lib/utils";

export interface BreakInput {
  /** "16" o "3:16" si el pasaje cruza capítulos. */
  verse: string;
  /** Primeras palabras del tramo. Vacío = principio del versículo. */
  starts_with?: string;
  kind: "slide" | "line";
}

export class PassageError extends Error {}

const bare = (w: string) => normalize(w).replace(/[^\p{L}\p{N}]/gu, "");

export function resolveBreaks(verses: Verse[], input: BreakInput[]): PassageBreak[] {
  const out: PassageBreak[] = [];
  for (const b of input) {
    const m = b.verse.trim().match(/^(?:(\d+):)?(\d+)$/);
    const verse = m ? verses.find((v) => v.verse === Number(m[2]) && (!m[1] || v.chapter === Number(m[1]))) : undefined;
    if (!verse) throw new PassageError(`El versículo ${b.verse} no está en el pasaje.`);
    const wanted = (b.starts_with ?? "").split(/\s+/).map(bare).filter(Boolean);
    let w = 0;
    if (wanted.length) {
      const words = verse.text.split(/\s+/).map(bare);
      w = words.findIndex((_, i) => wanted.every((x, k) => words[i + k] === x));
      if (w < 0) throw new PassageError(`No encuentro "${b.starts_with}" en el versículo ${b.verse}. Copiá las palabras tal como están en el texto.`);
    }
    out.push({ c: verse.chapter, v: verse.verse, w, kind: b.kind });
  }
  return out;
}
