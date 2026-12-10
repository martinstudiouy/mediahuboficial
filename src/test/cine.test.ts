import { describe, expect, it } from "vitest";
import { applyBrandColors, CINE_STYLES, cycles, normalizeCine, normalizeLoop, requiredFeatures, STYLE_PARAMS } from "@/lib/loops/cine";
import { GALLERY, GALLERY_CATEGORIES } from "@/lib/loops/gallery";
import { DEFAULT_LOOP } from "@/lib/loops/presets";
import { styleShader } from "@/lib/loops/shaders";

describe("loops cinematográficos", () => {
  it("tiene 12 estilos con 4 a 8 controles cada uno", () => {
    expect(CINE_STYLES).toHaveLength(12);
    for (const s of CINE_STYLES) {
      expect(STYLE_PARAMS[s].length).toBeGreaterThanOrEqual(4);
      expect(STYLE_PARAMS[s].length).toBeLessThanOrEqual(8);
      expect(styleShader(s)).toContain("vec4 style(");
    }
  });

  it("la galería trae 30+ presets en las 6 categorías, todos válidos", () => {
    expect(GALLERY.length).toBeGreaterThanOrEqual(30);
    for (const c of GALLERY_CATEGORIES) expect(GALLERY.some((g) => g.category === c)).toBe(true);
    expect(new Set(GALLERY.map((g) => g.id)).size).toBe(GALLERY.length);
    for (const g of GALLERY) {
      const n = normalizeLoop(g.config);
      expect(n.cine!.layers.length).toBeLessThanOrEqual(4);
      expect(n.cine!.layers).toEqual(g.config.cine!.layers);
    }
  });

  it("los loops viejos siguen igual", () => {
    expect(normalizeLoop(DEFAULT_LOOP)).toBe(DEFAULT_LOOP);
    expect(requiredFeatures(DEFAULT_LOOP)).toEqual([]);
  });

  it("normaliza datos rotos sin romper", () => {
    const c = normalizeCine({ speed: 99, layers: [{ style: "nope", colors: ["x"], params: { warp: 50 }, opacity: -1 } as never] }, ["#111111", "#222222", "#333333"]);
    expect(c.speed).toBe(3);
    expect(c.layers[0].style).toBe("mesh");
    expect(c.layers[0].colors[0]).toBe("#111111");
    expect(c.layers[0].opacity).toBe(0);
    const l = normalizeLoop({ ...DEFAULT_LOOP, period: 999, cine: { ...c, layers: [...c.layers, ...c.layers, ...c.layers, ...c.layers, ...c.layers] } });
    expect(l.period).toBe(60);
    expect(l.cine!.layers).toHaveLength(4);
  });

  it("los movimientos discretos usan vueltas enteras (loop sin corte)", () => {
    for (const speed of [0.25, 0.6, 1, 1.37, 3]) for (const b of [0.6, 1, 2, 3.5]) expect(Number.isInteger(cycles(b, speed))).toBe(true);
    expect(cycles(1, 0.25)).toBe(1);
  });

  it("pide el plan correcto y aplica los colores de marca", () => {
    const g = GALLERY.find((x) => x.config.cine!.layers.length > 1)!;
    expect(requiredFeatures(g.config)).toEqual(["loops_cinematic", "loops_layers"]);
    const b = applyBrandColors(g.config, { primary: "#aa0000", secondary: "#00aa00", accents: ["#0000aa"], background: "#010101" });
    expect(b.background).toBe("#010101");
    expect(b.cine!.layers[0].colors).toEqual(["#aa0000", "#00aa00", "#0000aa"]);
    expect(b.cine!.layers[1].colors).toEqual(["#00aa00", "#0000aa", "#aa0000"]);
  });
});
