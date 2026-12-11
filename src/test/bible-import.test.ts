// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { BibleImportError, missingBooks, parseBibleFile } from "@/lib/bible/importers";
import { bookIndex } from "@/lib/bible/importers/books";
import { decodeBible, encodeBible } from "@/lib/bible/imported";

const dir = join(__dirname, "../../e2e/fixtures/bibles");
const file = (name: string) => new Uint8Array(readFileSync(join(dir, name)));

describe("bookIndex", () => {
  it("reconoce números, códigos y nombres", () => {
    expect(bookIndex(1)).toBe(0);
    expect(bookIndex("43")).toBe(42);
    expect(bookIndex("JHN")).toBe(42);
    expect(bookIndex("1Cor")).toBe(45);
    expect(bookIndex("Juan")).toBe(42);
    expect(bookIndex("II Reyes")).toBe(11);
    expect(bookIndex("Psalm")).toBe(18);
    expect(bookIndex("Tobías")).toBeNull();
    expect(bookIndex(70)).toBeNull();
  });
});

describe("parseBibleFile", () => {
  it("Zefania: metadatos, notas fuera y libros no canónicos omitidos", () => {
    const b = parseBibleFile(file("zefania.xml"), "zefania.xml");
    expect(b.format).toBe("zefania");
    expect(b.name).toBe("Biblia de Prueba Zefania");
    expect(b.abbreviation).toBe("BPZ");
    expect(b.lang).toBe("es");
    expect(b.license).toBe("Dominio público");
    expect(b.books[0][0][1]).toBe("Y la tierra estaba desordenada y vacía.");
    expect(b.books[42][2][15]).toMatch(/^Porque de tal manera/);
    expect(b.verseCount).toBe(4);
    expect(b.skippedBooks).toEqual(["Tobías"]);
  });

  it("OSIS: versículos contenedores y con hitos sID/eID", () => {
    const b = parseBibleFile(file("osis.xml"), "osis.xml");
    expect(b.format).toBe("osis");
    expect(b.name).toBe("Test OSIS Bible");
    expect(b.lang).toBe("en");
    expect(b.books[42][2][15]).toBe("For God so loved the world, that he gave his only begotten Son.");
    expect(b.books[42][2][16]).toBe("For God sent not his Son into the world to condemn the world.");
  });

  it("USFM: quita notas y atributos \\w, une líneas poéticas", () => {
    const b = parseBibleFile(file("juan.usfm"), "juan.usfm");
    expect(b.format).toBe("usfm");
    expect(b.books[42][2][15]).toBe("Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree no se pierda.");
    expect(b.verseCount).toBe(2);
  });

  it("USX y zip con varios libros", () => {
    const zip = zipSync({ "release/ROM.usx": file("rom.usx") });
    const b = parseBibleFile(zip, "biblia-usx.zip");
    expect(b.format).toBe("usx");
    expect(b.books[44][7][27]).toBe("Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien.");
    expect(b.books[44][7][28]).toBe("Porque a los que antes conoció.");
    expect(b.name).toBe("biblia usx");

    const usfmZip = zipSync({ "43JHN.usfm": file("juan.usfm"), "readme.txt": strToU8("hola") });
    expect(parseBibleFile(usfmZip, "x.zip").format).toBe("usfm");
  });

  it("OpenSong", () => {
    const b = parseBibleFile(file("opensong.xml"), "opensong.xml");
    expect(b.format).toBe("opensong");
    expect(b.name).toBe("OpenSong Prueba");
    expect(b.books[18][22][0]).toBe("Jehová es mi pastor; nada me faltará.");
  });

  it("JSON scrollmapper y formato propio", () => {
    const b = parseBibleFile(file("scrollmapper.json"), "x.json");
    expect(b.name).toBe("Biblia JSON de Prueba");
    expect(b.abbreviation).toBe("BJP");
    expect(b.lang).toBe("pt");
    expect(b.books[42][2][15]).toBe("Porque Deus amou o mundo de tal maneira.");

    const own = JSON.stringify({ name: "Propia", lang: "en", books: [[["In the beginning."]]] });
    expect(parseBibleFile(strToU8(own), "own.json").books[0][0][0]).toBe("In the beginning.");

    const classic = JSON.stringify({ resultset: { row: [{ field: [1001001, 1, 1, 1, "Texto"] }] } });
    expect(parseBibleFile(strToU8(classic), "t_test.json").verseCount).toBe(1);
  });

  it("CSV con encabezado en español y separador en el texto", () => {
    const b = parseBibleFile(file("biblia.csv"), "biblia.csv");
    expect(b.format).toBe("csv");
    expect(b.books[42][2][15]).toBe("Porque de tal manera amó Dios al mundo; que ha dado a su Hijo.");
    expect(b.books[61][3][7]).toBe("Dios es amor.");
    expect(missingBooks(b.books)).toHaveLength(64);
  });

  it("Windows-1252 y CSV sin encabezado", () => {
    const bytes = new Uint8Array([...strToU8("43,3,16,Dios am"), 0xf3, ...strToU8(" al mundo\n")]);
    const b = parseBibleFile(bytes, "a.csv");
    expect(b.books[42][2][15]).toBe("Dios amó al mundo");
  });

  it("errores claros", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as BibleImportError).code;
      }
      return null;
    };
    expect(code(() => parseBibleFile(strToU8("<XMLBIBLE><BIBLEBOOK"), "a.xml"))).toBe("xml");
    expect(code(() => parseBibleFile(strToU8("<html><body/></html>"), "a.xml"))).toBe("unknown");
    expect(code(() => parseBibleFile(strToU8("{nope"), "a.json"))).toBe("json");
    expect(code(() => parseBibleFile(strToU8("<XMLBIBLE></XMLBIBLE>"), "a.xml"))).toBe("empty");
    expect(code(() => parseBibleFile(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2]), "a.zip"))).toBe("zip");
  });
});

describe("guardado comprimido", () => {
  it("ida y vuelta", () => {
    const b = parseBibleFile(file("zefania.xml"), "zefania.xml");
    const bytes = encodeBible({ name: b.name, lang: b.lang, license: b.license, books: b.books });
    const back = decodeBible("imp-x", bytes);
    expect(back.id).toBe("imp-x");
    expect(back.books[42][2][15]).toBe(b.books[42][2][15]);
  });
});

describe("XML tipo Beblia y UTF-16", () => {
  const xml = `<?xml version="1.0" encoding="utf-16"?><bible translation="Reina Valera Prueba" language="es"><testament name="Old"><book number="1"><chapter number="1"><verse number="1">En el principio creó Dios los cielos y la tierra.</verse></chapter></book></testament><testament name="New"><book number="43"><chapter number="3"><verse number="16">Porque de tal manera amó Dios al mundo.</verse></chapter></book></testament></bible>`;
  it("lee libro/capítulo/versículo con números", () => {
    const p = parseBibleFile(new TextEncoder().encode(xml), "SpanishRVBible.xml");
    expect(p.format).toBe("beblia");
    expect(p.name).toBe("Reina Valera Prueba");
    expect(p.books[0][0][0]).toContain("En el principio");
    expect(p.books[42][2][15]).toContain("de tal manera");
    expect(p.verseCount).toBe(2);
  });
  it("decodifica UTF-16 con BOM (archivos guardados en Windows)", () => {
    const body = "﻿" + xml;
    const bytes = new Uint8Array(body.length * 2);
    for (let i = 0; i < body.length; i++) { bytes[i * 2] = body.charCodeAt(i) & 0xff; bytes[i * 2 + 1] = body.charCodeAt(i) >> 8; }
    const p = parseBibleFile(bytes, "biblia.xml");
    expect(p.books[0][0][0]).toContain("creó Dios");
  });
});
