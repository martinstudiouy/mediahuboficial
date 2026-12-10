import type { Song, SongSection } from "@/lib/db/types";

export interface LyricSlide {
  sectionId: string;
  sectionLabel: string;
  sectionType: SongSection["type"];
  lines: string[];
}

/** Divide el texto de una sección en diapositivas: respeta líneas en blanco y luego agrupa de a `maxLines`. */
export function splitSection(section: SongSection, maxLines: number): LyricSlide[] {
  const chunks = section.text.split(/\n\s*\n/);
  const slides: LyricSlide[] = [];
  for (const chunk of chunks) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i += maxLines) {
      slides.push({ sectionId: section.id, sectionLabel: section.label, sectionType: section.type, lines: lines.slice(i, i + maxLines) });
    }
  }
  return slides;
}

export function resolveOrder(song: Song, arrangementId: string | null): SongSection[] {
  const byId = new Map(song.sections.map((s) => [s.id, s]));
  const arrangement = song.arrangements.find((a) => a.id === arrangementId) ?? song.arrangements[0];
  if (!arrangement || arrangement.order.length === 0) return song.sections;
  return arrangement.order.map((id) => byId.get(id)).filter((s): s is SongSection => Boolean(s));
}

export function songSlides(song: Song, arrangementId: string | null, maxLines: number): LyricSlide[] {
  return resolveOrder(song, arrangementId).flatMap((s) => splitSection(s, maxLines));
}
