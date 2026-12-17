/**
 * Operaciones puras del editor de diseño: crear elementos, alinear, distribuir,
 * ordenar capas, duplicar y el imán de guías al mover.
 */
import type { AnnouncementSlide } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import type { Design, DesignElement, ShapeKind } from "./types";

/** Proporción del lienzo: 1 % de alto mide 0,5625 % de ancho. */
export const CANVAS_RATIO = 16 / 9;

const base = (p: Partial<DesignElement> & Pick<DesignElement, "type">): DesignElement => ({
  id: uid(),
  x: 10,
  y: 10,
  w: 30,
  h: 20,
  rotation: 0,
  opacity: 1,
  anim: "none",
  ...p,
});

export type TextPreset = "title" | "subtitle" | "body";

export function newText(preset: TextPreset, text: string): DesignElement {
  if (preset === "title")
    return base({ type: "text", text, font: "heading", size: 12, weight: 800, color: "#ffffff", align: "center", lineHeight: 1.05, x: 10, y: 32, w: 80, h: 20, shadow: true });
  if (preset === "subtitle")
    return base({ type: "text", text, font: "heading", size: 6, weight: 600, color: "#ffffff", align: "center", lineHeight: 1.15, x: 15, y: 55, w: 70, h: 10 });
  return base({ type: "text", text, font: "body", size: 4, weight: 400, color: "#ffffff", align: "center", lineHeight: 1.35, x: 20, y: 68, w: 60, h: 14 });
}

export function newShape(shape: ShapeKind, color = "#6E4BFF"): DesignElement {
  const square = shape === "ellipse" || shape === "star" || shape === "diamond" || shape === "triangle";
  // Un cuadrado de 30 % de alto ocupa 30/1,78 % de ancho.
  const h = 30;
  const w = square ? h / CANVAS_RATIO : 40;
  if (shape === "line") return base({ type: "shape", shape, fill: color, x: 30, y: 49.5, w: 40, h: 1 });
  return base({ type: "shape", shape, fill: color, x: 50 - w / 2, y: 50 - h / 2, w, h, radius: shape === "rect" ? 6 : 0 });
}

/** Imagen con su proporción (ancho/alto en píxeles), centrada y a lo sumo 60 % del lienzo. */
export function newImage(mediaId: string, aspect = 16 / 9): DesignElement {
  let h = 60;
  let w = (h * aspect) / CANVAS_RATIO;
  if (w > 60) {
    w = 60;
    h = (w * CANVAS_RATIO) / aspect;
  }
  return base({ type: "image", mediaId, fit: "cover", x: 50 - w / 2, y: 50 - h / 2, w, h, radius: 0 });
}

export function newSticker(sticker: string, text?: string, isWord = false): DesignElement {
  const h = isWord ? 10 : 18;
  const w = isWord ? 22 : h / CANVAS_RATIO;
  return base({ type: "sticker", sticker, stickerText: text, x: 50 - w / 2, y: 50 - h / 2, w, h, anim: "pop" });
}

// ───────────── Selección ─────────────

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function boxOf(els: DesignElement[]): Box | null {
  if (!els.length) return null;
  const x = Math.min(...els.map((e) => e.x));
  const y = Math.min(...els.map((e) => e.y));
  const r = Math.max(...els.map((e) => e.x + e.w));
  const b = Math.max(...els.map((e) => e.y + e.h));
  return { x, y, w: r - x, h: b - y };
}

const round = (n: number) => Math.round(n * 100) / 100;

export function patchMany(design: Design, ids: string[], fn: (e: DesignElement) => Partial<DesignElement>): Design {
  const set = new Set(ids);
  return design.map((e) => (set.has(e.id) && !e.locked ? { ...e, ...fn(e) } : e));
}

export function moveBy(design: Design, ids: string[], dx: number, dy: number): Design {
  return patchMany(design, ids, (e) => ({ x: round(e.x + dx), y: round(e.y + dy) }));
}

export type AlignMode = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

/** Alinea respecto de la página (una sola capa o si se pide) o del conjunto seleccionado. */
export function align(design: Design, ids: string[], mode: AlignMode, to: "page" | "selection" = ids.length > 1 ? "selection" : "page"): Design {
  const sel = design.filter((e) => ids.includes(e.id));
  const ref = to === "page" ? { x: 0, y: 0, w: 100, h: 100 } : boxOf(sel);
  if (!ref) return design;
  return patchMany(design, ids, (e) => {
    switch (mode) {
      case "left":
        return { x: round(ref.x) };
      case "hcenter":
        return { x: round(ref.x + ref.w / 2 - e.w / 2) };
      case "right":
        return { x: round(ref.x + ref.w - e.w) };
      case "top":
        return { y: round(ref.y) };
      case "vcenter":
        return { y: round(ref.y + ref.h / 2 - e.h / 2) };
      case "bottom":
        return { y: round(ref.y + ref.h - e.h) };
    }
  });
}

/** Reparte el espacio libre entre tres o más capas, en horizontal o vertical. */
export function distribute(design: Design, ids: string[], axis: "h" | "v"): Design {
  const sel = design.filter((e) => ids.includes(e.id) && !e.locked);
  if (sel.length < 3) return design;
  const pos = axis === "h" ? "x" : "y";
  const size = axis === "h" ? "w" : "h";
  const sorted = [...sel].sort((a, b) => a[pos] - b[pos]);
  const start = sorted[0][pos];
  const end = Math.max(...sorted.map((e) => e[pos] + e[size]));
  const total = sorted.reduce((n, e) => n + e[size], 0);
  const gap = (end - start - total) / (sorted.length - 1);
  const next = new Map<string, number>();
  let cursor = start;
  for (const e of sorted) {
    next.set(e.id, round(cursor));
    cursor += e[size] + gap;
  }
  return design.map((e) => (next.has(e.id) ? { ...e, [pos]: next.get(e.id)! } : e));
}

export type OrderOp = "front" | "forward" | "backward" | "back";

/** Cambia el orden de las capas (el final de la lista queda adelante). */
export function reorder(design: Design, ids: string[], op: OrderOp): Design {
  const set = new Set(ids);
  const picked = design.filter((e) => set.has(e.id));
  const rest = design.filter((e) => !set.has(e.id));
  if (!picked.length) return design;
  if (op === "front") return [...rest, ...picked];
  if (op === "back") return [...picked, ...rest];
  const out = [...design];
  if (op === "forward") {
    for (let i = out.length - 2; i >= 0; i--) {
      if (set.has(out[i].id) && !set.has(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
    }
  } else {
    for (let i = 1; i < out.length; i++) {
      if (set.has(out[i].id) && !set.has(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
    }
  }
  return out;
}

/** Copia las capas con ids nuevos, corridas un poco. Devuelve el diseño y los ids nuevos. */
export function duplicate(design: Design, ids: string[], offset = 2): { design: Design; ids: string[] } {
  const copies = design
    .filter((e) => ids.includes(e.id))
    .map((e) => ({ ...e, id: uid(), locked: false, x: round(e.x + offset), y: round(e.y + offset) }));
  return { design: [...design, ...copies], ids: copies.map((c) => c.id) };
}

/** Pega capas copiadas (con ids nuevos). */
export function paste(design: Design, clip: DesignElement[], offset = 2): { design: Design; ids: string[] } {
  const copies = clip.map((e) => ({ ...e, id: uid(), x: round(e.x + offset), y: round(e.y + offset) }));
  return { design: [...design, ...copies], ids: copies.map((c) => c.id) };
}

export function remove(design: Design, ids: string[]): Design {
  const set = new Set(ids);
  return design.filter((e) => !set.has(e.id) || e.locked);
}

// ───────────── Imán ─────────────

export interface Guide {
  axis: "x" | "y";
  at: number;
}

/**
 * Ajusta un movimiento para que los bordes o el centro de la caja se peguen a la
 * página (bordes y centro) o a otras capas, si quedan a menos de `threshold` %.
 */
export function snap(box: Box, others: Box[], threshold = 1): { dx: number; dy: number; guides: Guide[] } {
  const xTargets = [0, 50, 100, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
  const yTargets = [0, 50, 100, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  const xs = [box.x, box.x + box.w / 2, box.x + box.w];
  const ys = [box.y, box.y + box.h / 2, box.y + box.h];
  const best = (points: number[], targets: number[]) => {
    let d = Infinity;
    let at = 0;
    for (const p of points)
      for (const t of targets) {
        const diff = t - p;
        if (Math.abs(diff) < Math.abs(d)) {
          d = diff;
          at = t;
        }
      }
    return Math.abs(d) <= threshold ? { d, at } : null;
  };
  const bx = best(xs, xTargets);
  const by = best(ys, yTargets);
  const guides: Guide[] = [];
  if (bx) guides.push({ axis: "x", at: bx.at });
  if (by) guides.push({ axis: "y", at: by.at });
  return { dx: bx?.d ?? 0, dy: by?.d ?? 0, guides };
}

// ───────────── Conversión ─────────────

/** El texto más grande del diseño (sirve de nombre de la diapositiva). */
export function designTitle(design: Design | undefined): string {
  const texts = (design ?? []).filter((e) => e.type === "text" && !e.hidden && e.text?.trim());
  if (!texts.length) return "";
  const t = texts.reduce((a, b) => ((b.size ?? 0) > (a.size ?? 0) ? b : a));
  return t.text!.replace(/\s*\n\s*/g, " ").trim().slice(0, 80);
}

/** Pasa un anuncio del diseño rápido (título, texto, imagen, stickers) al lienzo libre, sin cambiar cómo se ve. */
export function slideToDesign(slide: AnnouncementSlide): Design {
  const out: Design = [];
  const split = slide.layout === "split" && !!slide.media_id;
  const full = slide.layout === "image" && !!slide.media_id;
  if (slide.media_id && slide.layout !== "text") {
    out.push(base({ type: "image", mediaId: slide.media_id, fit: "cover", x: 0, y: 0, w: split ? 50 : 100, h: 100, name: undefined }));
  }
  if (!full) {
    const x = split ? 54 : 8;
    const w = split ? 40 : 84;
    const alignTo = split ? "left" : "center";
    if (slide.title) out.push({ ...newText("title", slide.title), x, w, y: slide.body ? 30 : 38, h: 22, size: split ? 9 : 12, align: alignTo });
    if (slide.body) out.push({ ...newText("body", slide.body), x, w, y: slide.title ? 56 : 40, h: 20, size: 4.2, align: alignTo });
  }
  for (const s of slide.stickers ?? []) {
    const isWord = !!s.text;
    const h = (isWord ? 10 : 17) * s.scale;
    const w = isWord ? 22 * s.scale : h / CANVAS_RATIO;
    const col = s.pos % 3;
    const row = Math.floor(s.pos / 3);
    const cx = [6, 50, 94][col];
    const cy = [9, 50, 91][row];
    const x = col === 0 ? cx : col === 1 ? cx - w / 2 : cx - w;
    const y = row === 0 ? cy : row === 1 ? cy - h / 2 : cy - h;
    out.push(base({ type: "sticker", sticker: s.sticker, stickerText: s.text, x: round(x), y: round(y), w: round(w), h: round(h), anim: s.anim === "none" ? "none" : "pop" }));
  }
  return out;
}
