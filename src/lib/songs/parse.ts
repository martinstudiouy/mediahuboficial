import type { LyricStyle } from "./style";
import type { Arrangement, SectionType, SongSection } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import { parseSectionHeader, SECTION_LABELS } from "./sections";

export interface ParsedSong {
  title: string;
  author: string;
  key: string;
  bpm: number | null;
  ccli: string;
  tags: string[];
  sections: SongSection[];
  arrangements: Arrangement[];
  /** Estilo detectado en el archivo de origen (tipografía, negrita…). */
  style?: LyricStyle;
}

export const emptyParsed = (): ParsedSong => ({
  title: "",
  author: "",
  key: "",
  bpm: null,
  ccli: "",
  tags: [],
  sections: [],
  arrangements: [],
});

type Lang = "es" | "en" | "pt";

function makeLabel(type: SectionType, n: number | null, lang: Lang): string {
  const base = SECTION_LABELS[lang][type];
  return n ? `${base} ${n}` : base;
}

/**
 * Convierte letras pegadas en secciones y un arreglo por defecto.
 * - Respeta encabezados ("Verso 1", "[Coro]").
 * - Sin encabezados: bloques separados por línea en blanco; los bloques repetidos se
 *   detectan como Coro y se reutilizan en el arreglo.
 */
export function parseLyricsText(input: string, lang: Lang = "es"): Pick<ParsedSong, "sections" | "arrangements"> {
  const text = input.replace(/\r\n?/g, "\n").trim();
  if (!text) return { sections: [], arrangements: [] };

  const lines = text.split("\n");
  const hasHeaders = lines.some((l) => parseSectionHeader(l) !== null);

  const blocks: Array<{ header: ReturnType<typeof parseSectionHeader>; body: string[] }> = [];
  if (hasHeaders) {
    let current: (typeof blocks)[number] | null = null;
    for (const raw of lines) {
      const header = parseSectionHeader(raw);
      if (header) {
        current = { header, body: [] };
        blocks.push(current);
      } else {
        if (!current) {
          current = { header: null, body: [] };
          blocks.push(current);
        }
        current.body.push(raw.trimEnd());
      }
    }
  } else {
    for (const chunk of text.split(/\n\s*\n/)) {
      blocks.push({ header: null, body: chunk.split("\n").map((l) => l.trimEnd()) });
    }
  }

  const sections: SongSection[] = [];
  const order: string[] = [];
  const byBody = new Map<string, SongSection>();
  const counters: Partial<Record<SectionType, number>> = {};

  // Bloques sin encabezado que se repiten: candidatos a coro.
  const repeats = new Map<string, number>();
  for (const b of blocks) {
    const body = tidy(b.body);
    if (!b.header && body) repeats.set(body, (repeats.get(body) ?? 0) + 1);
  }

  for (const block of blocks) {
    const body = tidy(block.body);
    // Encabezado vacío ("Coro" sin texto) = repetir la sección del mismo tipo ya definida.
    if (block.header && !body) {
      const existing = [...sections].reverse().find(
        (s) => s.type === block.header!.type && (block.header!.number === null || s.label.endsWith(` ${block.header!.number}`)),
      );
      if (existing) order.push(existing.id);
      continue;
    }
    if (!body) continue;

    const seen = byBody.get(body);
    if (seen) {
      order.push(seen.id);
      continue;
    }

    let type: SectionType;
    let number: number | null;
    if (block.header) {
      type = block.header.type;
      number = block.header.number;
    } else {
      type = (repeats.get(body) ?? 0) > 1 ? "chorus" : "verse";
      number = null;
    }
    counters[type] = (counters[type] ?? 0) + 1;
    if (number === null && (type === "verse" || counters[type]! > 1)) number = counters[type]!;

    const section: SongSection = { id: uid(), type, label: makeLabel(type, number, lang), text: body };
    sections.push(section);
    byBody.set(body, section);
    order.push(section.id);
  }

  const arrangements: Arrangement[] =
    sections.length > 0 ? [{ id: uid(), name: lang === "en" ? "Default" : lang === "pt" ? "Padrão" : "Predeterminado", order }] : [];
  return { sections, arrangements };
}

function tidy(lines: string[]): string {
  // Conserva líneas en blanco internas (cortes manuales) pero no al inicio ni al final.
  return lines.join("\n").replace(/^\s*\n+|\n+\s*$/g, "").replace(/\n{3,}/g, "\n\n").trim();
}
