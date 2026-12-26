import { designTitle } from "@/lib/design/ops";
import { slideStyle } from "@/lib/songs/style";
import { splitPassageAt, type PassageBreak } from "@/lib/bible/breaks";
import { loadBible, getPassage, splitPassage } from "@/lib/bible/data";
import { cleanOverride } from "@/lib/live/transitions";
import { getDB } from "@/lib/db/database";
import { parseReference } from "@/lib/bible/reference";
import { versionInfo } from "@/lib/bible/versions";
import type { ServiceItem, Song } from "@/lib/db/types";
import type { Slide } from "@/lib/live/types";
import { songSlides } from "@/lib/songs/slides";
import type { Locale } from "@/lib/i18n";

export interface SlideOptions {
  maxLines: number;
  locale: Locale;
  /** Licencia CCLI de la iglesia: se muestra en la última diapositiva de cada canción. */
  ccliLicense?: string;
}

/** Créditos en la primera diapositiva; licencia CCLI en la última. */
function footerFor(i: number, last: number, credits: string, license: string, author: string): string | undefined {
  if (i === last && license) return (i === 0 && author ? `${author} · ${license}` : license) || undefined;
  if (i === 0) return credits || undefined;
  return undefined;
}

export function songToSlides(song: Song, arrangementId: string | null, opts: SlideOptions, idPrefix = song.id): Slide[] {
  const credits = [song.author, song.ccli ? `CCLI ${song.ccli}` : ""].filter(Boolean).join(" · ");
  const lyricSlides = songSlides(song, arrangementId, opts.maxLines);
  const last = lyricSlides.length - 1;
  const license = opts.ccliLicense ? `${song.ccli ? `CCLI ${song.ccli} · ` : ""}${opts.locale === "en" ? "CCLI License" : opts.locale === "pt" ? "Licença CCLI" : "Licencia CCLI"} ${opts.ccliLicense}` : "";
  return lyricSlides.map((s, i) => ({
    id: `${idPrefix}:${i}`,
    kind: "lyrics" as const,
    lines: s.lines,
    label: s.sectionLabel,
    group: s.sectionType,
    footer: footerFor(i, last, credits, license, song.author),
    style: slideStyle(song, s.section, s.index),
    ref: { sectionId: s.sectionId, index: s.index },
  }));
}

export async function scriptureToSlides(reference: string, versionId: string, opts: SlideOptions, idPrefix: string, breaks?: PassageBreak[]): Promise<Slide[]> {
  const ref = parseReference(reference, opts.locale);
  if (!ref) return [];
  const bible = await loadBible(versionId);
  const verses = getPassage(bible, ref);
  const abbr = versionInfo(versionId)?.abbreviation ?? versionId.toUpperCase();
  const parts = breaks?.length
    ? splitPassageAt(verses, ref, opts.locale, abbr, breaks)
    : splitPassage(verses, ref, opts.locale, abbr).map((s) => ({ lines: [s.text], reference: s.reference }));
  return parts.map((s, i) => ({
    id: `${idPrefix}:${i}`,
    kind: "scripture" as const,
    lines: s.lines,
    footer: s.reference,
    label: s.reference.split(" · ")[0],
    group: "scripture" as const,
  }));
}

export async function itemToSlides(item: ServiceItem, songs: Map<string, Song>, opts: SlideOptions): Promise<Slide[]> {
  return withTransitions(item, await baseSlides(item, songs, opts));
}

/** Aplica la transición del ítem y la de cada diapositiva (la más específica gana). */
export function withTransitions(item: ServiceItem, slides: Slide[]): Slide[] {
  const own = cleanOverride(item.transition);
  const per = item.slide_transitions ?? {};
  if (!own && Object.keys(per).length === 0) return slides;
  return slides.map((slide) => {
    const one = cleanOverride(per[slide.id]);
    const merged = own || one || slide.transition ? { ...slide.transition, ...own, ...one } : undefined;
    return merged ? { ...slide, transition: merged } : slide;
  });
}

async function baseSlides(item: ServiceItem, songs: Map<string, Song>, opts: SlideOptions): Promise<Slide[]> {
  switch (item.kind) {
    case "song": {
      const song = songs.get(item.song_id);
      return song && !song.deleted_at ? songToSlides(song, item.arrangement_id, opts, item.id) : [];
    }
    case "scripture":
      return scriptureToSlides(item.reference, item.version_id, opts, item.id, item.breaks);
    case "title":
      return [{ id: `${item.id}:0`, kind: "title", lines: [item.title], subtitle: item.subtitle || undefined, label: item.title, group: "title" }];
    case "note":
      return [{ id: `${item.id}:0`, kind: "text", lines: item.text.split("\n").filter(Boolean), label: item.text.slice(0, 24), group: "other" }];
    case "header":
      return [];
    case "media":
      return mediaToSlides(item);
    case "deck": {
      const deck = await getDB().decks.get(item.deck_id);
      if (!deck || deck.deleted_at) return [];
      return deck.slides.map((s, i) => ({
        id: `${item.id}:${i}`,
        kind: "announcement" as const,
        lines: s.title ? [s.title] : [],
        subtitle: s.body || undefined,
        label: (s.design ? designTitle(s.design) : s.title) || `${deck.name} ${i + 1}`,
        group: "announcement" as const,
        mediaId: s.media_id ?? undefined,
        background: s.background,
        layout: s.layout,
        stickers: s.stickers?.length ? s.stickers : undefined,
        design: s.design,
      }));
    }
  }
}

/** Imagen, video o loop a pantalla completa: una diapositiva sin texto con su propio fondo. */
async function mediaToSlides(item: Extract<ServiceItem, { kind: "media" }>): Promise<Slide[]> {
  const db = getDB();
  const base = { id: `${item.id}:0`, kind: "announcement" as const, lines: [], label: item.name, group: "announcement" as const, layout: "image" as const };
  if (item.source === "loop") {
    const loop = await db.loops.get(item.ref_id);
    if (!loop || loop.deleted_at) return [];
    return [{ ...base, background: { kind: "loop", id: loop.id, name: loop.name, loop: loop.config } }];
  }
  const media = await db.media.get(item.ref_id);
  if (!media || media.deleted_at || (media.type !== "image" && media.type !== "video")) return [];
  return [{ ...base, background: { kind: "media", id: media.id, name: media.name, mediaType: media.type } }];
}
