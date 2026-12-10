import { describe, expect, it } from "vitest";
import { parseLyricsText } from "@/lib/songs/parse";
import { parseSectionHeader } from "@/lib/songs/sections";
import { splitSection, songSlides } from "@/lib/songs/slides";
import { newSong } from "@/lib/db/repo";

describe("encabezados de sección", () => {
  it.each([
    ["Verso 1", "verse", 1],
    ["[Coro]", "chorus", null],
    ["CHORUS 2:", "chorus", 2],
    ["Pre-coro", "prechorus", null],
    ["(Puente)", "bridge", null],
    ["V2", "verse", 2],
  ])("%s", (line, type, number) => {
    expect(parseSectionHeader(line)).toEqual({ type, number });
  });

  it("no confunde una línea de letra con un encabezado", () => {
    expect(parseSectionHeader("Cuán grande es Él")).toBeNull();
    expect(parseSectionHeader("Coro de ángeles cantan")).toBeNull();
  });
});

describe("parseLyricsText", () => {
  it("respeta encabezados y repite el coro sin duplicarlo", () => {
    const { sections, arrangements } = parseLyricsText(
      "Verso 1\nLínea a\nLínea b\n\nCoro\nGloria\nAleluya\n\nVerso 2\nLínea c\n\nCoro",
    );
    expect(sections.map((s) => s.label)).toEqual(["Verso 1", "Coro", "Verso 2"]);
    const ids = sections.map((s) => s.id);
    expect(arrangements[0].order).toEqual([ids[0], ids[1], ids[2], ids[1]]);
  });

  it("sin encabezados detecta el coro por repetición", () => {
    const { sections, arrangements } = parseLyricsText("Tu amor\nme alcanzó\n\nSanto es\nel Señor\n\nTu gracia\nme salvó\n\nSanto es\nel Señor");
    expect(sections.map((s) => s.type)).toEqual(["verse", "chorus", "verse"]);
    expect(sections.map((s) => s.label)).toEqual(["Verso 1", "Coro", "Verso 2"]);
    expect(arrangements[0].order).toHaveLength(4);
  });
});

describe("diapositivas de canciones", () => {
  it("agrupa de a N líneas y respeta cortes manuales", () => {
    const slides = splitSection({ id: "s", type: "verse", label: "Verso 1", text: "1\n2\n3\n\n4\n5" }, 2);
    expect(slides.map((s) => s.lines)).toEqual([["1", "2"], ["3"], ["4", "5"]]);
  });

  it("sigue el orden del arreglo", () => {
    const parsed = parseLyricsText("Verso 1\nA\n\nCoro\nB\n\nCoro");
    const song = { ...newSong("ws"), ...parsed };
    expect(songSlides(song, null, 4).map((s) => s.lines[0])).toEqual(["A", "B", "B"]);
  });
});
