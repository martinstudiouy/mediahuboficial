import { describe, expect, it } from "vitest";
import { applyLyricStyle, cleanStyle, mergeSectionAt, mergeStyles, replaceChunk, slideStyle, splitSectionAt } from "@/lib/songs/style";
import { splitSection } from "@/lib/songs/slides";
import { searchFonts, googleCssUrl, type CatalogFont } from "@/lib/fonts/google";
import { UndoStack } from "@/lib/songs/history";
import type { SongSection } from "@/lib/db/types";

const sec = (text: string, extra: Partial<SongSection> = {}): SongSection => ({ id: "s1", type: "verse", label: "Verso 1", text, ...extra });

describe("estilos de letra en capas", () => {
  it("la capa más específica gana y se ignoran vacíos", () => {
    const m = mergeStyles({ font: "Lora", size: 1.2, color: "#fff" }, { size: 0.8, color: "" }, { bold: true });
    expect(m).toEqual({ font: "Lora", size: 0.8, color: "#fff", bold: true });
    expect(cleanStyle({ color: "" })).toBeUndefined();
  });
  it("canción → sección → diapositiva", () => {
    const s = sec("a\nb", { style: { italic: true, size: 1.1 }, slide_styles: { "1": { size: 1.5 } } });
    expect(slideStyle({ style: { font: "Inter", italic: false } }, s, 0)).toEqual({ font: "Inter", italic: true, size: 1.1 });
    expect(slideStyle({ style: { font: "Inter" } }, s, 1)).toEqual({ font: "Inter", italic: true, size: 1.5 });
  });
  it("convierte a CSS", () => {
    const css = applyLyricStyle({ fontSize: "10cqh" }, { size: 1.5, bold: true, underline: true, outline: 0.4, outlineColor: "#f00", letterSpacing: 0.1 }, 8);
    expect(css.fontSize).toBe("12cqh");
    expect(css.fontWeight).toBe(800);
    expect(css.textDecoration).toBe("underline");
    expect(css.WebkitTextStroke).toBe("0.4cqh #f00");
    expect(css.letterSpacing).toBe("0.1em");
  });
});

describe("dividir, unir y editar diapositivas", () => {
  const text = "uno\ndos\ntres\ncuatro";
  it("dividir inserta un corte", () => {
    const t = splitSectionAt(text, ["uno", "dos", "tres", "cuatro"], 2);
    expect(t).toBe("uno\ndos\n\ntres\ncuatro");
    expect(splitSection(sec(t), 4).map((s) => s.lines)).toEqual([["uno", "dos"], ["tres", "cuatro"]]);
  });
  it("unir quita el corte", () => {
    const r = mergeSectionAt("uno\ndos\n\n\ntres", ["uno", "dos"], ["tres"]);
    expect(r).toEqual({ text: "uno\ndos\ntres", merged: true });
    expect(mergeSectionAt("uno\ndos\ntres", ["uno"], ["dos"]).merged).toBe(false);
  });
  it("líneas por diapositiva propias de la sección", () => {
    expect(splitSection(sec("a\nb\nc\nd", { lines_per_slide: 4 }), 2)).toHaveLength(1);
    expect(splitSection(sec("a\nb\nc\nd"), 2)).toHaveLength(2);
  });
  it("edición directa reemplaza el fragmento", () => {
    expect(replaceChunk("x\n\nuno\ndos", ["uno", "dos"], ["UNO", "DOS", "TRES"])).toBe("x\n\nUNO\nDOS\nTRES");
  });
});

describe("catálogo de tipografías", () => {
  const list: CatalogFont[] = [
    { family: "Montserrat", category: "sans", weights: [400, 700], italic: true },
    { family: "Lora", category: "serif", weights: [400], italic: false },
    { family: "Noto Serif Montenegro", category: "serif", weights: [400], italic: false },
  ];
  it("busca sin acentos, primero los que empiezan", () => {
    expect(searchFonts(list, "mont").map((f) => f.family)).toEqual(["Montserrat", "Noto Serif Montenegro"]);
    expect(searchFonts(list, "", "serif")).toHaveLength(2);
  });
  it("arma la URL de Google Fonts", () => {
    expect(googleCssUrl("Open Sans", [700, 400], true)).toBe("https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,700;1,400;1,700&display=swap");
  });
});

describe("deshacer / rehacer", () => {
  it("agrupa cambios seguidos y rehace", () => {
    const h = new UndoStack<number>(10, 0);
    h.record(1);
    h.record(2);
    expect(h.undo(3)).toBe(2);
    expect(h.undo(2)).toBe(1);
    expect(h.canUndo).toBe(false);
    expect(h.redo(1)).toBe(2);
  });
});
