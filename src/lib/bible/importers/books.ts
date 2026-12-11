/**
 * Identificación de libros al importar: códigos OSIS y USFM, números 1–66 y
 * nombres/abreviaturas en español, inglés y portugués (los de books.ts).
 */
import { normalize } from "@/lib/utils";
import { BOOKS } from "../books";

export const OSIS = "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(" ");
export const USFM = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");

const key = (s: string) => normalize(s).replace(/[\s._-]+/g, "");

const INDEX = (() => {
  const m = new Map<string, number>();
  const put = (k: string, i: number) => {
    const kk = key(k);
    if (kk && !m.has(kk)) m.set(kk, i);
  };
  BOOKS.forEach((b, i) => {
    put(OSIS[i], i);
    put(USFM[i], i);
    put(b.es, i);
    put(b.en, i);
    put(b.pt, i);
    b.aliases.forEach((a) => put(a, i));
  });
  // Variantes frecuentes en archivos.
  [["Psalm", 18], ["Salmo", 18], ["Canticles", 21], ["Song of Songs", 21], ["Cantar de los Cantares", 21], ["Revelations", 65], ["Apocalypse", 65], ["Ecclesiastico", -1]].forEach(
    ([k, i]) => typeof i === "number" && i >= 0 && put(String(k), i),
  );
  // "I Samuel", "II Reyes", "1º Juan"…
  BOOKS.forEach((b, i) => {
    for (const name of [b.es, b.en, b.pt]) {
      const m2 = /^([123]) (.+)$/.exec(name);
      if (m2) {
        const roman = ["I", "II", "III"][Number(m2[1]) - 1];
        put(`${roman} ${m2[2]}`, i);
        put(`${m2[1]}º ${m2[2]}`, i);
      }
    }
  });
  return m;
})();

/** Índice 0–65 del libro, o null si no es parte del canon de 66 (p. ej. deuterocanónicos). */
export function bookIndex(id: string | number | null | undefined): number | null {
  if (id === null || id === undefined) return null;
  const s = String(id).trim();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return n >= 1 && n <= 66 ? n - 1 : null;
  }
  const hit = INDEX.get(key(s));
  return hit === undefined ? null : hit;
}
