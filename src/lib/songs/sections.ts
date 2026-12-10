import type { SectionType } from "@/lib/db/types";
import { normalize } from "@/lib/utils";

export const SECTION_TYPES: SectionType[] = [
  "verse", "prechorus", "chorus", "bridge", "intro", "interlude", "outro", "tag", "other",
];

export const SECTION_LABELS: Record<"es" | "en" | "pt", Record<SectionType, string>> = {
  es: { verse: "Verso", prechorus: "Precoro", chorus: "Coro", bridge: "Puente", intro: "Intro", interlude: "Interludio", outro: "Final", tag: "Tag", other: "Otro" },
  en: { verse: "Verse", prechorus: "Pre-Chorus", chorus: "Chorus", bridge: "Bridge", intro: "Intro", interlude: "Interlude", outro: "Outro", tag: "Tag", other: "Other" },
  pt: { verse: "Verso", prechorus: "Pré-refrão", chorus: "Refrão", bridge: "Ponte", intro: "Intro", interlude: "Interlúdio", outro: "Final", tag: "Tag", other: "Outro" },
};

/** Abreviatura corta para chips de arreglo: V1, C, P, PC… */
export function sectionShort(type: SectionType, label: string): string {
  const n = label.match(/\d+/)?.[0] ?? "";
  const letter: Record<SectionType, string> = {
    verse: "V", prechorus: "PC", chorus: "C", bridge: "P", intro: "I", interlude: "IN", outro: "F", tag: "T", other: "O",
  };
  return `${letter[type]}${n}`;
}

const HEADER_WORDS: Array<[RegExp, SectionType]> = [
  [/^(pre[\s-]?coro|pre[\s-]?chorus|pre[\s-]?refrao)$/, "prechorus"],
  [/^(verso|verse|estrofa|estrofe|v)$/, "verse"],
  [/^(coro|chorus|refran|refrao|estribillo|c)$/, "chorus"],
  [/^(puente|bridge|ponte|p|b)$/, "bridge"],
  [/^(intro|introduccion|introducao)$/, "intro"],
  [/^(interludio|interlude|instrumental)$/, "interlude"],
  [/^(final|outro|ending|coda|fin)$/, "outro"],
  [/^(tag|vamp)$/, "tag"],
];

/**
 * Reconoce encabezados de sección: "Verso 1", "[Coro]", "Chorus 2:", "PRE-CORO", "V1", "(Puente)".
 */
export function parseSectionHeader(line: string): { type: SectionType; number: number | null } | null {
  const cleaned = normalize(line.trim())
    .replace(/^[[(\s]+|[\]):\s]+$/g, "")
    .trim();
  if (!cleaned || cleaned.length > 24) return null;
  const m = cleaned.match(/^([a-z][a-z\s-]*?)\s*(\d+)?$/);
  if (!m) return null;
  const word = m[1].trim();
  for (const [re, type] of HEADER_WORDS) {
    if (re.test(word)) {
      // Letras sueltas solo cuentan con número o corchetes (para no confundir con un verso de 1 letra).
      if (word.length === 1 && !m[2] && !/^[[(]/.test(line.trim())) return null;
      return { type, number: m[2] ? Number(m[2]) : null };
    }
  }
  return null;
}
