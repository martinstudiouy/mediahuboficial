// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importOpenLyrics, importProPresenter6, importSongFile, importSongSelectText, importSongSelectUsr, ImportError, rtfToText } from "@/lib/songs/import";

const OPENLYRICS = `<?xml version="1.0" encoding="UTF-8"?>
<song xmlns="http://openlyrics.info/namespace/2009/song" version="0.8">
  <properties>
    <titles><title>Sublime gracia</title></titles>
    <authors><author>John Newton</author></authors>
    <key>G</key><tempo type="bpm">72</tempo><ccliNo>22025</ccliNo>
    <verseOrder>v1 c v2 c</verseOrder>
    <themes><theme>Gracia</theme></themes>
  </properties>
  <lyrics>
    <verse name="v1"><lines>Sublime gracia del Señor<br/>que a mí, pecador, salvó</lines></verse>
    <verse name="c"><lines>Coro línea uno<br/>Coro línea dos</lines></verse>
    <verse name="v2"><lines>Segunda estrofa</lines></verse>
  </lyrics>
</song>`;

describe("importadores", () => {
  it("OpenLyrics con orden de versos", () => {
    const song = importOpenLyrics(OPENLYRICS);
    expect(song.title).toBe("Sublime gracia");
    expect(song.author).toBe("John Newton");
    expect(song.bpm).toBe(72);
    expect(song.ccli).toBe("22025");
    expect(song.tags).toEqual(["Gracia"]);
    expect(song.sections.map((s) => s.label)).toEqual(["Verso 1", "Coro", "Verso 2"]);
    expect(song.sections[0].text).toBe("Sublime gracia del Señor\nque a mí, pecador, salvó");
    const [v1, c, v2] = song.sections.map((s) => s.id);
    expect(song.arrangements[0].order).toEqual([v1, c, v2, c]);
  });

  it("SongSelect .usr", () => {
    const usr = [
      "[File]",
      "Type=SongSelect Import File",
      "[S A1234567]",
      "Title=Cuán grande es Él",
      "Author=Carl Boberg | Stuart Hine",
      "Fields=Verse 1/tChorus",
      "Words=Señor mi Dios/nal contemplar los cielos/tMi corazón/nentona la canción",
      "Keys=C",
    ].join("\n");
    const song = importSongSelectUsr(usr);
    expect(song.title).toBe("Cuán grande es Él");
    expect(song.author).toBe("Carl Boberg, Stuart Hine");
    expect(song.ccli).toBe("1234567");
    expect(song.sections.map((s) => s.type)).toEqual(["verse", "chorus"]);
    expect(song.sections[1].text).toBe("Mi corazón\nentona la canción");
  });

  it("SongSelect .txt con pie CCLI", () => {
    const txt = "Way Maker\n\nVerse 1\nYou are here\nmoving in our midst\n\nChorus\nWay maker\n\nCCLI Song # 7115744\nOsinachi Kalu Okoro Egbu\n© 2016 Integrity Music\nCCLI License # 11111";
    const song = importSongSelectText(txt, "en");
    expect(song.title).toBe("Way Maker");
    expect(song.ccli).toBe("7115744");
    expect(song.author).toBe("Osinachi Kalu Okoro Egbu");
    expect(song.sections.map((s) => s.label)).toEqual(["Verse 1", "Chorus"]);
  });

  it("ProPresenter 6 con texto plano en base64", () => {
    const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
    const xml = `<RVPresentationDocument CCLISongTitle="Digno" CCLIAuthor="Autor">
      <array rvXMLIvarName="groups">
        <RVSlideGrouping name="Verse 1"><array><RVDisplaySlide><array><RVTextElement PlainText="${b64("Línea 1\nLínea 2")}"/></array></RVDisplaySlide></array></RVSlideGrouping>
        <RVSlideGrouping name="Chorus"><array><RVDisplaySlide><array><RVTextElement PlainText="${b64("Digno es")}"/></array></RVDisplaySlide></array></RVSlideGrouping>
      </array></RVPresentationDocument>`;
    const song = importProPresenter6(xml);
    expect(song.title).toBe("Digno");
    expect(song.sections.map((s) => [s.type, s.text])).toEqual([
      ["verse", "Línea 1\nLínea 2"],
      ["chorus", "Digno es"],
    ]);
  });

  it("RTF simple a texto", () => {
    expect(rtfToText("{\\rtf1\\ansi{\\fonttbl\\f0 Arial;}\\f0 Hola\\par Se\\'f1or}")).toBe("Hola\nSeñor");
  });

  it("elige importador por contenido y avisa ProPresenter 7", () => {
    expect(importSongFile("x.xml", OPENLYRICS).title).toBe("Sublime gracia");
    expect(importSongFile("Mi canción.txt", "A\nB\n\nC\nD").title).toBe("Mi canción");
    expect(() => importSongFile("song.pro", "\u0000\u0001binario")).toThrow(ImportError);
  });
});
