import { describe, expect, it } from "vitest";
import { align, boxOf, designTitle, distribute, duplicate, moveBy, newShape, newText, paste, remove, reorder, slideToDesign, snap } from "@/lib/design/ops";
import { normalizeLowerThird } from "@/lib/design/lower-thirds";
import { DESIGN_TEMPLATES, designTemplateSlide } from "@/lib/design/templates";
import type { DesignElement } from "@/lib/design/types";

const box = (id: string, x: number, y: number, w = 10, h = 10, extra: Partial<DesignElement> = {}): DesignElement => ({ id, type: "shape", x, y, w, h, rotation: 0, opacity: 1, ...extra });

describe("diseño libre", () => {
  it("alinea una capa en la página y varias entre sí", () => {
    const d = [box("a", 5, 5), box("b", 40, 30, 20, 20)];
    expect(align(d, ["a"], "hcenter").find((e) => e.id === "a")!.x).toBe(45);
    expect(align(d, ["a"], "bottom").find((e) => e.id === "a")!.y).toBe(90);
    const both = align(d, ["a", "b"], "left");
    expect(both.map((e) => e.x)).toEqual([5, 5]);
    const mid = align(d, ["a", "b"], "vcenter");
    // Caja de la selección: y 5 a 50 → centro 27,5.
    expect(mid.find((e) => e.id === "a")!.y).toBe(22.5);
  });

  it("no mueve capas bloqueadas", () => {
    const d = [box("a", 5, 5, 10, 10, { locked: true })];
    expect(moveBy(d, ["a"], 10, 10)[0].x).toBe(5);
    expect(align(d, ["a"], "right")[0].x).toBe(5);
    expect(remove(d, ["a"])).toHaveLength(1);
  });

  it("reparte el espacio entre tres capas", () => {
    const d = [box("a", 0, 0), box("b", 15, 0), box("c", 80, 0)];
    const out = distribute(d, ["a", "b", "c"], "h");
    expect(out.find((e) => e.id === "b")!.x).toBe(40);
  });

  it("ordena capas: al frente, al fondo, una adelante y una atrás", () => {
    const d = [box("a", 0, 0), box("b", 0, 0), box("c", 0, 0)];
    expect(reorder(d, ["a"], "front").map((e) => e.id)).toEqual(["b", "c", "a"]);
    expect(reorder(d, ["c"], "back").map((e) => e.id)).toEqual(["c", "a", "b"]);
    expect(reorder(d, ["a"], "forward").map((e) => e.id)).toEqual(["b", "a", "c"]);
    expect(reorder(d, ["c"], "backward").map((e) => e.id)).toEqual(["a", "c", "b"]);
  });

  it("duplica y pega con ids nuevos y corridos", () => {
    const d = [box("a", 10, 10)];
    const r = duplicate(d, ["a"]);
    expect(r.design).toHaveLength(2);
    expect(r.ids[0]).not.toBe("a");
    expect(r.design[1].x).toBe(12);
    const p = paste(d, [d[0]], 4);
    expect(p.design[1].y).toBe(14);
  });

  it("el imán pega al centro de la página y a otras capas", () => {
    const s = snap({ x: 44.6, y: 10, w: 10, h: 10 }, [], 1);
    expect(s.dx).toBeCloseTo(0.4);
    expect(s.guides).toContainEqual({ axis: "x", at: 50 });
    const s2 = snap({ x: 20, y: 30.5, w: 10, h: 10 }, [{ x: 60, y: 30, w: 10, h: 10 }], 1);
    expect(s2.dy).toBeCloseTo(-0.5);
    expect(snap({ x: 20, y: 20, w: 10, h: 10 }, [], 1).guides).toHaveLength(0);
  });

  it("pasa un anuncio rápido al lienzo sin perder título, texto, imagen ni stickers", () => {
    const d = slideToDesign({ id: "s", title: "Retiro", body: "Sábado", media_id: "m1", layout: "split", background: null, stickers: [{ id: "x", sticker: "heart", pos: 2, scale: 1, anim: "pulse" }] });
    expect(d.map((e) => e.type)).toEqual(["image", "text", "text", "sticker"]);
    expect(d[0]).toMatchObject({ x: 0, w: 50, mediaId: "m1" });
    expect(designTitle(d)).toBe("Retiro");
    const st = d[3];
    expect(st.x + st.w).toBeCloseTo(94, 0);
  });

  it("los textos y formas nuevos quedan dentro del lienzo", () => {
    for (const e of [newText("title", "Hola"), newText("body", "x"), newShape("ellipse"), newShape("line")]) {
      const b = boxOf([e])!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(100);
    }
  });

  it("las plantillas de diseño arman diapositivas con texto y fondo", () => {
    const t = (k: string) => k;
    for (const tpl of DESIGN_TEMPLATES) {
      const s = designTemplateSlide(tpl, t);
      expect(s.design!.length).toBeGreaterThan(1);
      expect(s.background).toBeTruthy();
      expect(new Set(s.design!.map((e) => e.id)).size).toBe(s.design!.length);
    }
  });

  it("normaliza tercios inferiores guardados", () => {
    expect(normalizeLowerThird({ title: "Juan", template: "otro" as never, side: "arriba" as never })).toEqual({ template: "classic", title: "Juan", subtitle: "", side: "left", accent: undefined });
    expect(normalizeLowerThird({ title: "x", accent: "red" }).accent).toBeUndefined();
    expect(normalizeLowerThird({ title: "x", accent: "#ff0000", template: "neon", side: "right" })).toMatchObject({ accent: "#ff0000", template: "neon", side: "right" });
  });
});
