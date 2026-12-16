import { describe, expect, it } from "vitest";
import { GALLERY, galleryPreset } from "@/lib/loops/gallery";
import { ANNOUNCEMENT_TEMPLATES, slideFromTemplate } from "@/lib/scene/announcement-templates";
import { addOverlay, GRADIENTS, gradientBackground, OVERLAY_IDS, overlayLayer, updateOverlays } from "@/lib/scene/backgrounds";
import { COUNTDOWN_TEMPLATES, countdownRemaining, countdownTemplate, formatClock, secondsUntil } from "@/lib/scene/countdown";
import { LYRIC_TEMPLATES } from "@/lib/scene/lyric-templates";
import { stickerAnchor, stickerDef, STICKERS } from "@/lib/scene/stickers";
import { cleanStyle } from "@/lib/songs/style";

describe("fondos en capas", () => {
  const base = gradientBackground(GRADIENTS[0], "Noche");
  it("suma hasta 3 animaciones encima y conserva la base", () => {
    let bg = addOverlay(null, overlayLayer("dust", "Polvo"), base);
    expect(bg.kind).toBe("layers");
    for (const id of OVERLAY_IDS) bg = addOverlay(bg, overlayLayer(id, id), base);
    expect(bg.kind === "layers" && bg.overlays.length).toBe(3);
    expect(bg.kind === "layers" && bg.base.id).toBe(base.id);
  });
  it("cambiar la opacidad no cambia el id; quitar todas deja el fondo base", () => {
    const bg = addOverlay(base, overlayLayer("rays", "Rayos"), base);
    if (bg.kind !== "layers") throw new Error();
    const dim = updateOverlays(bg, bg.overlays.map((o) => ({ ...o, opacity: 0.3 })));
    expect(dim.id).toBe(bg.id);
    expect(updateOverlays(bg, [])).toEqual(base);
  });
  it("las animaciones de capa existen y tienen fondo negro", () => {
    for (const id of OVERLAY_IDS) expect(galleryPreset(`ov-${id}`).config.background).toBe("#000000");
  });
  it("la galería suma fondos nuevos con ids únicos", () => {
    expect(GALLERY.length).toBeGreaterThanOrEqual(46);
    expect(new Set(GALLERY.map((g) => g.id)).size).toBe(GALLERY.length);
    expect(GRADIENTS.length).toBe(16);
  });
});

describe("cuenta regresiva", () => {
  it("formatea y calcula lo que falta", () => {
    expect(formatClock(272)).toBe("4:32");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(0)).toBe("0:00");
    const c = { template: "ring", title: "", doneText: "", durationSec: 60, endsAt: 10_000 + 30_000, remainingSec: 60 };
    expect(countdownRemaining(c, 10_000)).toBe(30);
    expect(countdownRemaining({ ...c, endsAt: null, remainingSec: 12 })).toBe(12);
    expect(countdownRemaining(c, 99_000)).toBe(0);
  });
  it("hasta una hora: hoy o mañana", () => {
    const now = new Date(2026, 11, 20, 10, 0, 0);
    expect(secondsUntil("10:30", now)).toBe(1800);
    expect(secondsUntil("9:00", now)).toBe(23 * 3600);
    expect(secondsUntil("mañana", now)).toBeNull();
  });
  it("plantilla desconocida usa la primera", () => {
    expect(countdownTemplate("nada").id).toBe(COUNTDOWN_TEMPLATES[0].id);
  });
});

describe("stickers y plantillas", () => {
  it("cada sticker de ícono tiene trazados y cada id es único", () => {
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(STICKERS.length);
    for (const s of STICKERS) if (s.kind === "icon") expect(s.paths?.length).toBeGreaterThan(0);
  });
  it("la grilla 3×3 ubica las esquinas", () => {
    expect(stickerAnchor(0)).toMatchObject({ left: "6%", top: "9%", tx: "0%", ty: "0%" });
    expect(stickerAnchor(8)).toMatchObject({ left: "94%", top: "91%", tx: "-100%", ty: "-100%" });
  });
  it("las plantillas de anuncios usan stickers y fondos que existen", () => {
    for (const tpl of ANNOUNCEMENT_TEMPLATES) {
      for (const s of tpl.stickers) expect(stickerDef(s.sticker)).toBeTruthy();
      if (tpl.background.startsWith("loop:")) expect(galleryPreset(tpl.background.slice(5)).id).toBe(tpl.background.slice(5));
      else expect(GRADIENTS.some((g) => g.id === tpl.background)).toBe(true);
      const slide = slideFromTemplate(tpl, "Título", "Texto", (id) => (id === "welcome" ? "Bienvenidos" : undefined));
      expect(slide.title).toBe("Título");
      expect(slide.background).toBeTruthy();
      expect(slide.stickers?.length).toBe(tpl.stickers.length);
    }
  });
  it("las plantillas de letras son estilos válidos", () => {
    expect(LYRIC_TEMPLATES.length).toBe(12);
    for (const tpl of LYRIC_TEMPLATES) expect(cleanStyle(tpl.style)).toEqual(tpl.style);
  });
});
