/**
 * Plantillas de diseño de Mediahub para el lienzo libre (diseños originales).
 * Cada una arma sus capas con textos del idioma de quien la usa.
 */
import type { AnnouncementSlide } from "@/lib/db/types";
import type { BaseBackground } from "@/lib/live/types";
import { templateBackground } from "@/lib/scene/announcement-templates";
import { uid } from "@/lib/utils";
import { CANVAS_RATIO, designTitle } from "./ops";
import type { Design, DesignElement } from "./types";

type T = (key: string) => string;

export interface DesignTemplate {
  id: string;
  /** Degradé (id de GRADIENTS) o loop de la galería ("loop:<id>"). */
  background: string;
  build: (t: T) => Design;
}

const el = (p: Partial<DesignElement> & Pick<DesignElement, "type" | "x" | "y" | "w" | "h">): DesignElement => ({
  id: uid(),
  rotation: 0,
  opacity: 1,
  anim: "none",
  ...p,
});
const text = (p: Partial<DesignElement> & Pick<DesignElement, "x" | "y" | "w" | "h" | "text">) =>
  el({ type: "text", font: "heading", size: 8, weight: 800, color: "#ffffff", align: "center", lineHeight: 1.1, ...p });
const sq = (h: number) => h / CANVAS_RATIO;

export const DESIGN_TEMPLATES: DesignTemplate[] = [
  {
    id: "event",
    background: "royal",
    build: (t) => [
      el({ type: "shape", shape: "ellipse", x: 68, y: -18, w: sq(80), h: 80, fill: "#A996FF", fill2: "#6E4BFF", opacity: 0.35, anim: "fade" }),
      text({ x: 7, y: 16, w: 30, h: 7, text: t("dt.event.kicker"), font: "body", size: 3.4, weight: 700, color: "#FF7A59", align: "left", uppercase: true, letterSpacing: 0.2, anim: "fade" }),
      text({ x: 7, y: 25, w: 62, h: 34, text: t("dt.event.title"), size: 13, align: "left", lineHeight: 0.98, anim: "rise" }),
      el({ type: "shape", shape: "rect", x: 7, y: 66, w: 33, h: 11, radius: 50, fill: "#FF7A59", anim: "pop", delay: 0.3 }),
      text({ x: 7, y: 66, w: 33, h: 11, text: t("dt.event.date"), font: "body", size: 4, weight: 700, color: "#15141E", anim: "pop", delay: 0.3 }),
      text({ x: 7, y: 80, w: 60, h: 7, text: t("dt.event.place"), font: "body", size: 3.2, weight: 500, color: "#F3F1EC", align: "left", opacity: 0.85, anim: "fade", delay: 0.45 }),
      el({ type: "sticker", sticker: "calendar", x: 76, y: 52, w: sq(26), h: 26, rotation: 8, anim: "pop", delay: 0.5 }),
    ],
  },
  {
    id: "welcome",
    background: "loop:jubilee",
    build: (t) => [
      text({ x: 10, y: 30, w: 80, h: 22, text: t("dt.welcome.title"), size: 15, weight: 900, uppercase: true, letterSpacing: 0.08, shadow: true, anim: "blur" }),
      el({ type: "shape", shape: "line", x: 42, y: 55, w: 16, h: 0.8, fill: "#FF7A59", anim: "fade", delay: 0.3 }),
      text({ x: 15, y: 60, w: 70, h: 10, text: t("dt.welcome.sub"), font: "body", size: 4.4, weight: 500, shadow: true, anim: "rise", delay: 0.4 }),
    ],
  },
  {
    id: "verse",
    background: "midnight",
    build: (t) => [
      text({ x: 8, y: 6, w: 20, h: 26, text: "“", font: "Playfair Display", size: 30, weight: 700, color: "#A996FF", align: "left", lineHeight: 1, anim: "fade" }),
      text({ x: 12, y: 26, w: 76, h: 36, text: t("dt.verse.text"), font: "Playfair Display", size: 6.6, weight: 500, italic: true, lineHeight: 1.25, anim: "fade", delay: 0.2 }),
      el({ type: "shape", shape: "line", x: 46, y: 70, w: 8, h: 0.6, fill: "#A996FF", anim: "fade", delay: 0.4 }),
      text({ x: 20, y: 74, w: 60, h: 7, text: t("dt.verse.ref"), font: "body", size: 3.2, weight: 700, uppercase: true, letterSpacing: 0.18, color: "#A996FF", anim: "rise", delay: 0.5 }),
    ],
  },
  {
    id: "offering",
    background: "goldenHour",
    build: (t) => [
      el({ type: "shape", shape: "rect", x: 0, y: 0, w: 44, h: 100, fill: "#15141E", opacity: 0.88, anim: "slide-left" }),
      el({ type: "sticker", sticker: "heart", x: 22 - sq(22) / 2, y: 22, w: sq(22), h: 22, anim: "pop", delay: 0.3 }),
      text({ x: 4, y: 50, w: 36, h: 18, text: t("dt.offering.title"), size: 7.5, align: "center", anim: "rise", delay: 0.35 }),
      text({ x: 50, y: 30, w: 44, h: 22, text: t("dt.offering.body"), font: "body", size: 4.2, weight: 600, color: "#15141E", align: "left", lineHeight: 1.35, anim: "fade", delay: 0.5 }),
      el({ type: "shape", shape: "rect", x: 50, y: 60, w: 30, h: 10, radius: 50, fill: "#15141E", anim: "pop", delay: 0.6 }),
      text({ x: 50, y: 60, w: 30, h: 10, text: t("dt.offering.cta"), font: "body", size: 3.4, weight: 700, color: "#FFE08A", anim: "pop", delay: 0.6 }),
    ],
  },
  {
    id: "youth",
    background: "loop:neonPulse",
    build: (t) => [
      el({ type: "shape", shape: "rect", x: -10, y: 36, w: 120, h: 30, fill: "#6E4BFF", fill2: "#FF4D8D", gradientAngle: 90, rotation: -6, opacity: 0.92, anim: "slide-right" }),
      text({ x: 5, y: 37, w: 90, h: 26, text: t("dt.youth.title"), font: "Bebas Neue", size: 20, weight: 400, rotation: -6, letterSpacing: 0.04, anim: "pop", delay: 0.25 }),
      text({ x: 20, y: 72, w: 60, h: 8, text: t("dt.youth.when"), font: "body", size: 4, weight: 700, uppercase: true, letterSpacing: 0.12, shadow: true, anim: "rise", delay: 0.45 }),
      el({ type: "sticker", sticker: "party", x: 82, y: 8, w: sq(22), h: 22, rotation: 12, anim: "pop", delay: 0.6 }),
    ],
  },
  {
    id: "baptism",
    background: "loop:riverOfLife",
    build: (t) => [
      el({ type: "shape", shape: "ellipse", x: 50 - sq(64) / 2, y: 18, w: sq(64), h: 64, fill: "#ffffff", opacity: 0.12, anim: "fade" }),
      el({ type: "shape", shape: "ellipse", x: 50 - sq(52) / 2, y: 24, w: sq(52), h: 52, stroke: "#ffffff", strokeWidth: 0.4, fill: "#ffffff00", anim: "fade", delay: 0.15 }),
      el({ type: "sticker", sticker: "dove", x: 50 - sq(16) / 2, y: 26, w: sq(16), h: 16, anim: "drop", delay: 0.3 }),
      text({ x: 15, y: 44, w: 70, h: 14, text: t("dt.baptism.title"), font: "DM Serif Display", size: 10, weight: 400, shadow: true, anim: "fade", delay: 0.4 }),
      text({ x: 20, y: 60, w: 60, h: 8, text: t("dt.baptism.sub"), font: "body", size: 3.6, weight: 500, shadow: true, anim: "rise", delay: 0.55 }),
    ],
  },
  {
    id: "prayer",
    background: "loop:candlelight",
    build: (t) => [
      text({ x: 20, y: 34, w: 60, h: 8, text: t("dt.prayer.kicker"), font: "body", size: 3.2, weight: 600, uppercase: true, letterSpacing: 0.3, color: "#FFE08A", anim: "fade" }),
      text({ x: 10, y: 43, w: 80, h: 16, text: t("dt.prayer.title"), font: "Playfair Display", size: 9, weight: 600, shadow: true, anim: "blur", delay: 0.2 }),
      text({ x: 20, y: 62, w: 60, h: 8, text: t("dt.prayer.sub"), font: "body", size: 3.4, weight: 400, opacity: 0.85, anim: "fade", delay: 0.45 }),
    ],
  },
  {
    id: "social",
    background: "violetNight",
    build: (t) => [
      text({ x: 8, y: 22, w: 84, h: 16, text: t("dt.social.title"), size: 11, weight: 900, anim: "rise" }),
      el({ type: "shape", shape: "rect", x: 26, y: 46, w: 48, h: 14, radius: 50, fill: "#ffffff", anim: "pop", delay: 0.25 }),
      text({ x: 26, y: 46, w: 48, h: 14, text: t("dt.social.handle"), font: "body", size: 5, weight: 800, color: "#6E4BFF", anim: "pop", delay: 0.25 }),
      text({ x: 15, y: 66, w: 70, h: 8, text: t("dt.social.sub"), font: "body", size: 3.4, weight: 500, opacity: 0.85, anim: "fade", delay: 0.45 }),
      el({ type: "sticker", sticker: "live", x: 76, y: 14, w: 20, h: 10, rotation: 6, stickerText: t("sticker.live"), anim: "pop", delay: 0.55 }),
    ],
  },
];

/** Crea una diapositiva con el diseño de la plantilla (ids nuevos). */
export function slideFromDesign(design: Design, background: BaseBackground | null): AnnouncementSlide {
  const fresh = design.map((e) => ({ ...e, id: uid() }));
  return { id: uid(), title: designTitle(fresh), body: "", media_id: null, layout: "text", background, design: fresh };
}

export function designTemplateSlide(tpl: DesignTemplate, t: T): AnnouncementSlide {
  const design = tpl.build(t);
  return slideFromDesign(design, templateBackground({ id: tpl.id, background: tpl.background, stickers: [] }, t(`dt.${tpl.id}.name`)));
}
