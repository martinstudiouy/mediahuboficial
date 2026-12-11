// Genera archivos de muestra para probar los importadores (node scripts/make-import-fixtures.mjs).
// Son archivos armados a mano con la estructura de cada formato; no contienen letras con derechos.
import { writeFileSync, mkdirSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
import initSqlJs from "sql.js";

const dir = new URL("../e2e/fixtures/import/", import.meta.url);
mkdirSync(dir, { recursive: true });
const w = (name, data) => writeFileSync(new URL(name, dir), data);

const rtf = (text, font = "Montserrat-Bold") =>
  `{\\rtf1\\ansi\\ansicpg1252\\cocoartf2639{\\fonttbl\\f0\\fswiss\\fcharset0 ${font};}{\\colortbl;\\red255\\green214\\blue10;}\\f0\\b\\fs120 \\cf1 ${text.replace(/\n/g, "\\\n")}}`;

// ── ProPresenter 7 (protobuf) ──
class Pb {
  constructor() { this.p = []; }
  v(n) { while (n > 0x7f) { this.p.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); } this.p.push(n); }
  bytes(no, b) { this.v(no * 8 + 2); this.v(b.length); for (const x of b) this.p.push(x); return this; }
  str(no, s) { return this.bytes(no, new TextEncoder().encode(s)); }
  uint(no, n) { this.v(no * 8); this.v(n); return this; }
  msg(no, m) { return this.bytes(no, m.done()); }
  done() { return Uint8Array.from(this.p); }
}
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const U = (n) => new Pb().str(1, uuid(n));
function pp7(title, groups, ccli = 0) {
  const doc = new Pb().msg(1, new Pb().str(1, "ProPresenter")).msg(2, U(999)).str(3, title);
  const arr = new Pb().msg(1, U(500)).str(2, "Principal");
  let cueN = 100;
  const cues = [];
  groups.forEach(([name, slides], gi) => {
    const cg = new Pb().msg(1, new Pb().msg(1, U(gi + 1)).str(2, name));
    for (const text of slides) {
      const id = cueN++;
      cg.msg(2, U(id));
      // Cue → acción → diapositiva → elemento → texto (anidado como en PP7).
      const textMsg = new Pb().bytes(5, new TextEncoder().encode(rtf(text)));
      const element = new Pb().msg(1, new Pb().str(2, "Texto").msg(13, textMsg));
      const slide = new Pb().msg(1, new Pb().msg(3, element));
      cues.push(new Pb().msg(1, U(id)).msg(10, new Pb().msg(23, slide)));
    }
    doc.msg(12, cg);
    arr.msg(3, U(gi + 1));
  });
  arr.msg(3, U(2)); // repite el coro
  doc.msg(11, arr);
  for (const c of cues) doc.msg(13, c);
  doc.msg(14, new Pb().str(1, "Autor de prueba").str(3, title).uint(6, ccli));
  return doc.done();
}
const PP7 = pp7("Gracia Admirable PP7", [["Verso 1", ["Línea uno del verso\nLínea dos del verso"]], ["Coro", ["Coro primera línea\nCoro segunda línea", "Coro tercera\nCoro cuarta"]]], 1234567);
w("cancion-pp7.pro", PP7);
w("paquete.proBundle", zipSync({ "cancion-pp7.pro": PP7, "Media/fondo.jpg": new Uint8Array([1, 2, 3]) }));

// ── ProPresenter 6 (XML) y biblioteca .pro6plx ──
const b64 = (s) => Buffer.from(s, "utf-8").toString("base64");
const pp6 = (title) => `<?xml version="1.0" encoding="utf-8"?>
<RVPresentationDocument CCLISongTitle="${title}" CCLIAuthor="Autora Seis" CCLISongNumber="7654321" versionNumber="600">
  <array rvXMLIvarName="groups">
    <RVSlideGrouping name="Verso 1"><array rvXMLIvarName="slides"><RVDisplaySlide><array rvXMLIvarName="displayElements">
      <RVTextElement PlainText="${b64("Primera línea seis\nSegunda línea seis")}"/></array></RVDisplaySlide></array></RVSlideGrouping>
    <RVSlideGrouping name="Coro"><array rvXMLIvarName="slides"><RVDisplaySlide><array rvXMLIvarName="displayElements">
      <RVTextElement PlainText="${b64("Coro seis\nAleluya")}"/></array></RVDisplaySlide></array></RVSlideGrouping>
  </array>
</RVPresentationDocument>`;
w("cancion.pro6", pp6("Canción Seis"));
w("biblioteca.pro6plx", zipSync({ "data.pro6pl": strToU8("<RVPlaylistDocument/>"), "Canción A.pro6": strToU8(pp6("Canción A")), "Canción B.pro6": strToU8(pp6("Canción B")) }));

// ── FreeShow ──
const show = {
  name: "Cuán Grande FreeShow",
  meta: { title: "Cuán Grande FreeShow", author: "Autor FS", CCLI: "1111111" },
  settings: {},
  slides: {
    a: { group: "Verse", color: "#5825f5", globalGroup: "verse", children: ["a2"], items: [{ style: "", lines: [{ text: [{ value: "Señor mi Dios", style: "font-family: Lora;font-weight: bold;" }] }, { text: [{ value: "al contemplar los cielos" }] }] }] },
    a2: { group: null, items: [{ lines: [{ text: [{ value: "el firmamento" }] }] }] },
    b: { group: "Chorus", globalGroup: "chorus", items: [{ lines: [{ text: [{ value: "Mi corazón entona" }] }, { text: [{ value: "la canción" }] }] }] },
  },
  layouts: { l1: { name: "Default", slides: [{ id: "a" }, { id: "b" }, { id: "b" }] } },
};
w("cancion.show", JSON.stringify(["show1", show]));
w("proyecto.project", JSON.stringify({ project: { name: "Domingo" }, shows: { s1: show, s2: { ...show, name: "Otra FS", meta: { title: "Otra FS" } } } }));

// ── Holyrics ──
w("holyrics.json", JSON.stringify([{ title: "Santo Holyrics", artist: "Banda H", key: "G", bpm: 70, lyrics: { paragraphs: [{ number: 1, description: "Verso", text: "Santo santo\nes el Señor" }, { number: 2, description: "Coro", text: "Digno digno\nes el Cordero" }] }, order: "1,2,1,2" }]));
w("holyrics.txt", "Título: Tu fidelidad Holyrics\nArtista: Coro H\n\nTu fidelidad es grande\ntu fidelidad incomparable\n\nCoro\nNadie como tú\nbendito Dios\n");
w("holyrics-backup.zip", zipSync({ "songs/uno.json": strToU8(JSON.stringify({ title: "Backup Uno", lyrics: "Uno\nDos" })), "songs/dos.json": strToU8(JSON.stringify({ title: "Backup Dos", lyrics: { full_text: "Tres\nCuatro\n\nCinco\nSeis" } })) }));

// ── EasyWorship (SQLite) ──
const SQL = await initSqlJs();
const songs = new SQL.Database();
songs.run("create table song (rowid integer primary key, title text, author text, copyright text, ccli_no text)");
songs.run("insert into song values (1, 'Alabaré EW', 'Autor EW', '', '2222222'), (2, 'Segunda EW', '', '', '')");
const words = new SQL.Database();
words.run("create table word (rowid integer primary key, song_id int, words text)");
words.run("insert into word values (1, 1, ?), (2, 2, ?)", [rtf("Verso 1\\par Alabaré alabaré\\par a mi Señor\\par\\par Coro\\par Juan vio el número", "Arial"), "Texto plano\nsegunda línea"]);
w("Songs.db", songs.export());
w("SongWords.db", words.export());
const main = new SQL.Database();
main.run("create table presentation (rowid integer primary key, title text, author text, reference_number text)");
main.run("create table slide (rowid integer primary key, presentation_id int, order_index int, rtf_content text)");
main.run("insert into presentation values (1, 'Programa EWSX', 'Autor X', '3333333')");
main.run("insert into slide values (1, 1, 0, ?), (2, 1, 1, ?)", [rtf("Primera diapo\\par del programa"), rtf("Segunda diapo\\par del programa")]);
w("programa.ewsx", zipSync({ "main.db": main.export(), "media/x.png": new Uint8Array([9]) }));

// ── OpenLyrics, OpenSong, ChordPro, SongSelect, RW ──
w("openlyrics.xml", `<?xml version="1.0" encoding="UTF-8"?>
<song xmlns="http://openlyrics.info/namespace/2009/song" version="0.9"><properties><titles><title>Sublime OL</title></titles><authors><author>Newton</author></authors><ccliNo>4444444</ccliNo><verseOrder>v1 c1 v1</verseOrder></properties>
<lyrics><verse name="v1"><lines>Sublime gracia<br/>del Señor</lines></verse><verse name="c1"><lines>Coro OL<br/>segunda</lines></verse></lyrics></song>`);
w("opensong.xml", `<?xml version="1.0" encoding="UTF-8"?><song><title>Grande OS</title><author>Autor OS</author><ccli>5555555</ccli><presentation>V1 C V1</presentation>
<lyrics>[V1]
.G       D
 Grande es el Señor
 digno de alabar
[C]
 Coro de OpenSong
; comentario
 segunda del coro</lyrics></song>`);
w("cancion.cho", `{title: Cristo vive ChordPro}
{artist: Autor CP}
{key: D}
{ccli: 6666666}
{start_of_verse: Verso 1}
[D]Cristo [A]vive hoy
[G]vive en mí
{end_of_verse}
{start_of_chorus}
[D]Él es el [G]Señor
{end_of_chorus}
`);
w("songselect.usr", `[File]\r\nType=SongSelect Import File\r\nVersion=3.0\r\n[S A7777777]\r\nTitle=Usr Song\r\nAuthor=Autor A | Autor B\r\nCopyright=Public Domain\r\nAdmin=\r\nKeys=E\r\nFields=Verse 1/tChorus\r\nWords=Línea uno/nLínea dos/tCoro uno/nCoro dos\r\n`);
w("songselect.txt", `Gloria SongSelect\n\nVerse 1\nGloria gloria\naleluya\n\nChorus\nCanto al Rey\n\nCCLI Song # 8888888\nAutor SS\n© 2020 Ejemplo\nFor use solely with the SongSelect® Terms of Use.\n`);
w("rw-projetor.txt", "Música: Ao Único RW\nIntérprete: Ministério RW\n\nAo único que é digno\nde receber a honra\n\n[Refrão]\nSanto santo\nsanto é o Senhor\n");
w("roto.pro6", "<RVPresentationDocument><no cierra");
w("binario.bin", new Uint8Array([0, 1, 2, 3, 0, 0, 0, 7, 8, 0, 1, 2, 0, 0, 5]));
console.log("ok");
