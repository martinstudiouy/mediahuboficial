import { describe, expect, it } from "vitest";
import { DEFAULT_KIT, fontStack, googleFontsHref, normalizeKit, resolveColor } from "@/lib/brand/kit";
import { contrast, extractPalette, suggestPalette } from "@/lib/brand/palette";

/** Imagen sintética: franjas de colores con la proporción pedida. */
function stripes(colors: Array<[number, number, number, number]>): Uint8ClampedArray {
  const total = colors.reduce((n, c) => n + c[3], 0);
  const out = new Uint8ClampedArray(total * 4);
  let i = 0;
  for (const [r, g, b, n] of colors)
    for (let k = 0; k < n; k++, i++) {
      out.set([r, g, b, 255], i * 4);
    }
  return out;
}

describe("kit de marca", () => {
  it("completa un kit vacío con los valores de fábrica", () => {
    expect(normalizeKit(null)).toEqual(DEFAULT_KIT);
    expect(normalizeKit({})).toEqual(DEFAULT_KIT);
  });

  it("descarta valores inválidos sin romper el resto", () => {
    const kit = normalizeKit({
      palette: { primary: "rojo", secondary: "#00FF00", accents: ["#123456", "nope"], background: "#000000", text: "#ffffff" },
      fonts: { heading: { family: "Comic Sans Inventada", source: "google" }, body: { family: "Lora", source: "google" } },
      styles: { lyrics: { ...DEFAULT_KIT.styles.lyrics, scale: 9, color: "javascript:alert(1)" } } as never,
    });
    expect(kit.palette.primary).toBe(DEFAULT_KIT.palette.primary);
    expect(kit.palette.secondary).toBe("#00ff00");
    expect(kit.palette.accents).toEqual(["#123456"]);
    expect(kit.fonts.heading).toEqual(DEFAULT_KIT.fonts.heading);
    expect(kit.fonts.body.family).toBe("Lora");
    expect(kit.styles.lyrics.scale).toBe(1.6);
    expect(kit.styles.lyrics.color).toBe("text");
  });

  it("resuelve colores de la paleta", () => {
    const p = { ...DEFAULT_KIT.palette, accents: ["#111111", "#222222"] };
    expect(resolveColor("primary", p)).toBe(p.primary);
    expect(resolveColor("accent:1", p)).toBe("#222222");
    expect(resolveColor("accent:5", p)).toBe(p.text);
    expect(resolveColor("#abcdef", p)).toBe("#abcdef");
  });

  it("arma la URL de Google Fonts y la pila de respaldo", () => {
    const href = googleFontsHref([{ family: "Playfair Display", source: "google" }, { family: "Inter", source: "google" }, { family: "x", source: "file", media_id: "m1" }]);
    expect(href).toContain("family=Playfair+Display:wght@");
    expect(href).toContain("family=Inter:wght@");
    expect(href).not.toContain("family=x");
    expect(fontStack({ family: "Lora", source: "google" })).toBe('"Lora", Georgia, serif');
    expect(fontStack({ family: "Mi fuente", source: "file", media_id: "m1" })).toContain('"mh-m1"');
  });
});

describe("paleta desde una imagen", () => {
  const sheet = stripes([
    [10, 12, 20, 500], // fondo casi negro
    [230, 40, 60, 250], // rojo de marca
    [20, 120, 230, 150], // azul
    [245, 245, 245, 100], // blanco
  ]);

  it("encuentra los colores principales ordenados por presencia", () => {
    const sw = extractPalette(sheet, 6);
    expect(sw[0].hex).toBe("#0a0c14");
    expect(sw.map((s) => s.hex)).toEqual(expect.arrayContaining(["#e6283c", "#1478e6", "#f5f5f5"]));
    expect(sw.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1, 5);
  });

  it("propone fondo oscuro, texto legible y primario saturado", () => {
    const p = suggestPalette(extractPalette(sheet, 6))!;
    expect(p.background).toBe("#0a0c14");
    expect(contrast(p.text, p.background)).toBeGreaterThan(7);
    expect(p.primary).toBe("#e6283c");
    expect(p.secondary).toBe("#1478e6");
  });

  it("ignora los píxeles transparentes", () => {
    const px = new Uint8ClampedArray([255, 0, 0, 0, 0, 0, 255, 255]);
    expect(extractPalette(px).map((s) => s.hex)).toEqual(["#0000ff"]);
  });
});
