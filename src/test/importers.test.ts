// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importFiles, type ImportEntry } from "@/lib/songs/importers";

const DIR = join(process.cwd(), "e2e/fixtures/import");
const wasm = join(process.cwd(), "node_modules/sql.js/dist/sql-wasm.wasm");
const load = (name: string) => ({ name, bytes: new Uint8Array(readFileSync(join(DIR, name))) });

let all: ImportEntry[] = [];
const byFile = (name: string) => all.filter((e) => e.file === name || e.file.startsWith(`${name} ›`) || e.file.includes(name));
const textOf = (e: ImportEntry, i = 0) => e.songs[i].sections.map((s) => s.text).join("\n");

describe("importación por lotes de todos los formatos", () => {
  it("procesa la carpeta de muestras", async () => {
    all = await importFiles(readdirSync(DIR).sort().map(load), "es", { sqlLocate: () => wasm });
    expect(all.length).toBeGreaterThan(10);
  });

  it("ProPresenter 7 (.pro protobuf): grupos, arreglo, CCLI y estilo", () => {
    const [e] = byFile("cancion-pp7.pro").filter((x) => x.file === "cancion-pp7.pro");
    expect(e.format).toBe("propresenter7");
    const s = e.songs[0];
    expect(s.title).toBe("Gracia Admirable PP7");
    expect(s.ccli).toBe("1234567");
    expect(s.author).toBe("Autor de prueba");
    expect(s.sections.map((x) => x.label)).toEqual(["Verso 1", "Coro"]);
    expect(s.sections[1].text).toBe("Coro primera línea\nCoro segunda línea\n\nCoro tercera\nCoro cuarta");
    expect(s.arrangements[0].order).toHaveLength(3);
    expect(s.style).toMatchObject({ font: "Montserrat", bold: true, color: "#ffd60a" });
  });

  it("paquetes .proBundle y .pro6plx", () => {
    expect(byFile("paquete.proBundle")[0].songs[0].title).toBe("Gracia Admirable PP7");
    expect(byFile("biblioteca.pro6plx").flatMap((e) => e.songs.map((s) => s.title)).sort()).toEqual(["Canción A", "Canción B"]);
  });

  it("ProPresenter 6", () => {
    const [e] = byFile("cancion.pro6");
    expect(e.format).toBe("propresenter6");
    expect(e.songs[0].ccli).toBe("7654321");
    expect(textOf(e)).toContain("Coro seis");
  });

  it("FreeShow: show y proyecto", () => {
    const [e] = byFile("cancion.show");
    expect(e.format).toBe("freeshow");
    const s = e.songs[0];
    expect(s.ccli).toBe("1111111");
    expect(s.sections[0].text).toBe("Señor mi Dios\nal contemplar los cielos\n\nel firmamento");
    expect(s.arrangements[0].order).toHaveLength(3);
    expect(s.style).toMatchObject({ font: "Lora", bold: true });
    expect(byFile("proyecto.project")[0].songs).toHaveLength(2);
  });

  it("Holyrics: JSON, texto y backup zip", () => {
    const j = byFile("holyrics.json")[0];
    expect(j.format).toBe("holyrics");
    expect(j.songs[0].arrangements[0].order).toHaveLength(4);
    expect(j.songs[0].bpm).toBe(70);
    const t = byFile("holyrics.txt")[0];
    expect(t.format).toBe("holyrics");
    expect(t.songs[0].title).toBe("Tu fidelidad Holyrics");
    expect(t.songs[0].author).toBe("Coro H");
    expect(byFile("holyrics-backup.zip").flatMap((e) => e.songs.map((s) => s.title)).sort()).toEqual(["Backup Dos", "Backup Uno"]);
  });

  it("EasyWorship: Songs.db + SongWords.db y .ewsx", () => {
    const db = all.find((e) => e.file.includes("Songs.db") && e.file.includes("SongWords.db"))!;
    expect(db.format).toBe("easyworship");
    expect(db.songs.map((s) => s.title)).toEqual(["Alabaré EW", "Segunda EW"]);
    expect(db.songs[0].ccli).toBe("2222222");
    expect(db.songs[0].sections.map((s) => s.type)).toEqual(["verse", "chorus"]);
    const x = all.find((e) => e.file.includes("programa.ewsx"))!;
    expect(x.songs[0].title).toBe("Programa EWSX");
    expect(x.songs[0].ccli).toBe("3333333");
    expect(textOf(x)).toContain("Segunda diapo");
  });

  it("OpenLyrics, OpenSong, ChordPro, SongSelect y RW", () => {
    expect(byFile("openlyrics.xml")[0].songs[0].ccli).toBe("4444444");
    const os = byFile("opensong.xml")[0];
    expect(os.format).toBe("opensong");
    expect(os.songs[0].sections[0].text).toBe("Grande es el Señor\ndigno de alabar");
    expect(os.songs[0].arrangements[0].order).toHaveLength(3);
    const cp = byFile("cancion.cho")[0];
    expect(cp.format).toBe("chordpro");
    expect(cp.songs[0].sections.map((s) => s.text)).toEqual(["Cristo vive hoy\nvive en mí", "Él es el Señor"]);
    expect(cp.songs[0].ccli).toBe("6666666");
    expect(byFile("songselect.usr")[0].songs[0].ccli).toBe("7777777");
    expect(byFile("songselect.txt")[0].songs[0].ccli).toBe("8888888");
    const rw = byFile("rw-projetor.txt")[0];
    expect(rw.songs[0].title).toBe("Ao Único RW");
    expect(rw.songs[0].sections.length).toBe(2);
  });

  it("informa errores sin frenar el lote", () => {
    expect(byFile("roto.pro6")[0].error).toBeTruthy();
    expect(byFile("binario.bin")[0].error).toBe("unsupported");
  });
});
