import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getPassage, searchText, splitPassage, type BibleData } from "@/lib/bible/data";
import { parseReference } from "@/lib/bible/reference";

const rv1909 = JSON.parse(readFileSync(new URL("../../public/bibles/rv1909.json", import.meta.url), "utf8")) as BibleData;

describe("Biblia", () => {
  it("tiene 66 libros con la cantidad correcta de capítulos", () => {
    expect(rv1909.books).toHaveLength(66);
    expect(rv1909.books[18]).toHaveLength(150); // Salmos
    expect(rv1909.books[65]).toHaveLength(22); // Apocalipsis
  });

  it("obtiene un pasaje, incluso entre capítulos", () => {
    const passage = getPassage(rv1909, parseReference("Gn 1:31-2:3")!);
    expect(passage.map((v) => `${v.chapter}:${v.verse}`)).toEqual(["1:31", "2:1", "2:2", "2:3"]);
    expect(getPassage(rv1909, parseReference("Jn 3:16")!)[0].text).toMatch(/de tal manera amó Dios al mundo/);
  });

  it("recorta versículos inexistentes", () => {
    expect(getPassage(rv1909, parseReference("Jn 3:35-99")!)).toHaveLength(2);
  });

  it("busca por texto sin importar tildes", () => {
    const hits = searchText(rv1909, "tal manera amo Dios");
    expect(hits[0].reference).toBe("Juan 3:16");
  });

  it("divide pasajes largos en diapositivas con referencia", () => {
    const ref = parseReference("1 Co 13:1-13")!;
    const slides = splitPassage(getPassage(rv1909, ref), ref, "es", "RV1909", 280);
    expect(slides.length).toBeGreaterThan(3);
    expect(slides[0].reference).toMatch(/^1 Corintios 13:1(-\d+)? · RV1909$/);
    for (const s of slides) expect(s.text.length).toBeLessThan(420);
  });
});
