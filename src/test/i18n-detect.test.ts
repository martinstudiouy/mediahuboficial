import { describe, expect, it } from "vitest";
import { detectLocale } from "@/lib/i18n";

describe("detectLocale", () => {
  it("elige el primer idioma soportado del navegador", () => {
    expect(detectLocale(["pt-BR", "en"])).toBe("pt");
    expect(detectLocale(["fr-FR", "en-US"])).toBe("en");
    expect(detectLocale(["es-UY"])).toBe("es");
    expect(detectLocale(["de"])).toBe("es");
    expect(detectLocale([])).toBe("es");
  });
});
