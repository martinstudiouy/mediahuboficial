/**
 * Plantillas "worship" para anuncios: textos de partida, diseño, fondo y stickers.
 * Los textos salen del diccionario del idioma de quien crea el anuncio.
 */
import type { AnnouncementSlide } from "@/lib/db/types";
import type { BaseBackground, PlacedSticker } from "@/lib/live/types";
import { galleryPreset } from "@/lib/loops/gallery";
import { GRADIENTS } from "./backgrounds";
import { uid } from "@/lib/utils";

export interface AnnouncementTemplate {
  id: string;
  /** Fondo: degradé (id de GRADIENTS) o loop de la galería ("loop:<id>"). */
  background: string;
  stickers: Array<Pick<PlacedSticker, "sticker" | "pos" | "scale" | "anim">>;
}

export const ANNOUNCEMENT_TEMPLATES: AnnouncementTemplate[] = [
  { id: "welcome", background: "loop:jubilee", stickers: [{ sticker: "welcome", pos: 0, scale: 1, anim: "float" }] },
  { id: "offering", background: "goldenHour", stickers: [{ sticker: "heart", pos: 2, scale: 0.9, anim: "pulse" }] },
  { id: "prayer", background: "loop:candlelight", stickers: [{ sticker: "hands", pos: 2, scale: 0.9, anim: "float" }] },
  { id: "event", background: "royal", stickers: [{ sticker: "calendar", pos: 2, scale: 0.9, anim: "pop" }, { sticker: "new", pos: 0, scale: 0.9, anim: "swing" }] },
  { id: "baptism", background: "loop:riverOfLife", stickers: [{ sticker: "dove", pos: 2, scale: 1, anim: "float" }] },
  { id: "groups", background: "duotone", stickers: [{ sticker: "chat", pos: 2, scale: 0.9, anim: "pop" }] },
  { id: "youth", background: "loop:neonPulse", stickers: [{ sticker: "party", pos: 2, scale: 1, anim: "swing" }] },
  { id: "communion", background: "midnight", stickers: [{ sticker: "cross", pos: 2, scale: 0.8, anim: "none" }] },
  { id: "verse", background: "spotlight", stickers: [{ sticker: "bible", pos: 2, scale: 0.8, anim: "float" }] },
  { id: "social", background: "violetNight", stickers: [{ sticker: "live", pos: 0, scale: 0.9, anim: "pulse" }] },
  { id: "kids", background: "sunsetGlow", stickers: [{ sticker: "star", pos: 2, scale: 1, anim: "spin" }] },
  { id: "thanks", background: "lilacMist", stickers: [{ sticker: "hallelujah", pos: 6, scale: 1, anim: "float" }] },
];

export function templateBackground(t: AnnouncementTemplate, name: string): BaseBackground {
  if (t.background.startsWith("loop:")) {
    const g = galleryPreset(t.background.slice(5));
    return { kind: "loop", id: `gallery:${g.id}`, name, loop: g.config };
  }
  const g = GRADIENTS.find((x) => x.id === t.background) ?? GRADIENTS[0];
  return { kind: "color", id: `grad:${g.id}`, name, color: g.css };
}

/** Crea una diapositiva de anuncio a partir de la plantilla (texto ya traducido). */
export function slideFromTemplate(t: AnnouncementTemplate, title: string, body: string, stickerText: (id: string) => string | undefined): AnnouncementSlide {
  return {
    id: uid(),
    title,
    body,
    media_id: null,
    layout: "text",
    background: templateBackground(t, title),
    stickers: t.stickers.map((s) => ({ ...s, id: uid(), text: stickerText(s.sticker) })),
  };
}
