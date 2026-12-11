import { describe, expect, it } from "vitest";
import { songToSlides } from "@/lib/services/slides";
import { newSong } from "@/lib/db/repo";
import { fromClipboardText } from "@/components/songs/lyrics-finder";
import { normalizeKit } from "@/lib/brand/kit";

const song = newSong("ws", {
  title: "Prueba",
  author: "Autora",
  ccli: "123",
  sections: [{ id: "a", type: "verse", label: "Verso 1", text: "uno\ndos\n\ntres\ncuatro" }],
  arrangements: [],
});

describe("licencia CCLI en la última diapositiva", () => {
  it("créditos al inicio y licencia al final", () => {
    const s = songToSlides(song, null, { maxLines: 2, locale: "es", ccliLicense: "998877" });
    expect(s[0].footer).toBe("Autora · CCLI 123");
    expect(s[1].footer).toBe("CCLI 123 · Licencia CCLI 998877");
  });
  it("sin licencia, como antes", () => {
    const s = songToSlides(song, null, { maxLines: 2, locale: "es" });
    expect(s[1].footer).toBeUndefined();
  });
  it("una sola diapositiva lleva todo", () => {
    const one = { ...song, sections: [{ ...song.sections[0], text: "uno" }] };
    expect(songToSlides(one, null, { maxLines: 2, locale: "en", ccliLicense: "5" })[0].footer).toBe("Autora · CCLI 123 · CCLI License 5");
  });
  it("el kit guarda solo dígitos", () => {
    expect(normalizeKit({ church: { ccliLicense: "CCLI 12-34", showLicense: false } }).church).toEqual({ ccliLicense: "1234", showLicense: false });
  });
});

describe("texto copiado de SongSelect", () => {
  it("trae título, autor y CCLI", () => {
    const f = fromClipboardText("Gloria SS\n\nVerse 1\nGloria\n\nCCLI Song # 8888888\nAutor SS\n© 2020\n");
    expect(f).toMatchObject({ title: "Gloria SS", author: "Autor SS", ccli: "8888888" });
    expect(f.text).toBe("Verse 1\nGloria");
  });
});
