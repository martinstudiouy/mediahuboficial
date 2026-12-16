import { describe, expect, it } from "vitest";
import { findBook, formatReference, parseReference } from "@/lib/bible/reference";

describe("parseReference", () => {
  it.each([
    ["Jn 3:16-18", { book: 42, chapter: 3, verse: 16, endChapter: 3, endVerse: 18 }],
    ["Juan 3:16", { book: 42, chapter: 3, verse: 16, endChapter: 3, endVerse: 16 }],
    ["1 Co 13:4-7", { book: 45, chapter: 13, verse: 4, endChapter: 13, endVerse: 7 }],
    ["1Cor 13", { book: 45, chapter: 13, verse: null, endChapter: 13, endVerse: null }],
    ["Sal 23", { book: 18, chapter: 23, verse: null, endChapter: 23, endVerse: null }],
    ["Gn 1:31-2:3", { book: 0, chapter: 1, verse: 31, endChapter: 2, endVerse: 3 }],
    ["Apocalipsis 21.4", { book: 65, chapter: 21, verse: 4, endChapter: 21, endVerse: 4 }],
    ["John 1:1", { book: 42, chapter: 1, verse: 1, endChapter: 1, endVerse: 1 }],
    ["Hch 2:38", { book: 43, chapter: 2, verse: 38, endChapter: 2, endVerse: 38 }],
    ["éxodo 20:1-17", { book: 1, chapter: 20, verse: 1, endChapter: 20, endVerse: 17 }],
    ["Song of Solomon 2:4", { book: 21, chapter: 2, verse: 4, endChapter: 2, endVerse: 4 }],
  ])("%s", (input, expected) => {
    expect(parseReference(input)).toEqual(expected);
  });

  it.each([
    ["juan 3 16", 42, 3, 16, 16],
    ["jn3:16", 42, 3, 16, 16],
    ["jn3 16", 42, 3, 16, 16],
    ["Juan 3.16", 42, 3, 16, 16],
    ["JUAN 3 16-18", 42, 3, 16, 18],
    ["juan 3 16 18", 42, 3, 16, 18],
    ["juan 3:16 al 18", 42, 3, 16, 18],
    ["  Juan   3 :  16  ", 42, 3, 16, 16],
    ["San Juan 3:16", 42, 3, 16, 16],
    ["Juan capítulo 3 versículo 16", 42, 3, 16, 16],
    ["juan cap 3 v 16", 42, 3, 16, 16],
    ["1ra de Juan 1 9", 61, 1, 9, 9],
    ["primera corintios 13 4 al 7", 45, 13, 4, 7],
    ["2da Timoteo 3:16", 54, 3, 16, 16],
    ["I Juan 4:8", 61, 4, 8, 8],
    ["salmo 23 v1", 18, 23, 1, 1],
    ["genesis1 1", 0, 1, 1, 1],
    ["Jn. 3.16.", 42, 3, 16, 16],
    ["john 3 16", 42, 3, 16, 16],
    ["joão 3 16", 42, 3, 16, 16],
  ])("tolera espacios y formatos: %s", (input, book, chapter, verse, endVerse) => {
    expect(parseReference(input)).toEqual({ book, chapter, verse, endChapter: chapter, endVerse });
  });

  it("rechaza texto que no es referencia", () => {
    expect(parseReference("amor de Dios 3")).not.toEqual(expect.objectContaining({ verse: 3 }));
    expect(parseReference("amor de Dios")).toBeNull();
    expect(parseReference("Jn 3:18-16")).toBeNull();
    expect(parseReference("Xyz 3:16")).toBeNull();
  });

  it("encuentra libros por prefijo según el idioma", () => {
    expect(findBook("Filipe", "pt")).toBe(49);
    expect(findBook("Mat")).toBe(39);
    expect(findBook("Jo", "pt")).toBe(42);
  });

  it("formatea en el idioma pedido", () => {
    const ref = parseReference("Jn 3:16-18")!;
    expect(formatReference(ref, "es")).toBe("Juan 3:16-18");
    expect(formatReference(ref, "en")).toBe("John 3:16-18");
    expect(formatReference(ref, "pt")).toBe("João 3:16-18");
  });
});
