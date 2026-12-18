import { describe, expect, it } from "vitest";
import { defaultOverlay, outputLinkUrl, overlayFromParams, publicLiveState } from "@/lib/live/output-links";
import { INITIAL_LIVE } from "@/lib/live/types";

const TOKEN = "3f2b8c1e-1111-4a2b-9c3d-123456789abc";

describe("enlaces de salida", () => {
  it("OBS arranca transparente, con letras abajo y sin anuncios", () => {
    expect(defaultOverlay("obs")).toEqual({ bg: "transparent", lyrics: "lower", ann: "hide" });
    expect(defaultOverlay("screen")).toEqual({ bg: "normal", lyrics: "normal", ann: "show" });
  });

  it("la dirección lleva solo lo que cambia respecto del tipo", () => {
    expect(outputLinkUrl({ kind: "screen", token: TOKEN, options: {} }, "https://x.com")).toBe(`https://x.com/out?t=${TOKEN}`);
    expect(outputLinkUrl({ kind: "obs", token: TOKEN, options: { bg: "green", lyrics: "lower" } }, "https://x.com")).toBe(`https://x.com/obs?t=${TOKEN}&bg=green`);
  });

  it("lee las opciones de la dirección e ignora valores inventados", () => {
    const o = overlayFromParams(new URLSearchParams("t=1&bg=camera&lyrics=lower&ann=nope"), "screen");
    expect(o).toEqual({ bg: "camera", lyrics: "lower", ann: "show" });
    expect(overlayFromParams(new URLSearchParams("bg=<script>"), "obs").bg).toBe("transparent");
  });

  it("lo que ve una pantalla externa no incluye datos internos del equipo", () => {
    const s = publicLiveState({
      ...INITIAL_LIVE,
      stageMessage: "Cortá en 2 minutos",
      section: { title: "Prédica", color: "#f00" },
      timer: { label: "", durationSec: 60, endsAt: null, remainingSec: 60 },
      next: INITIAL_LIVE.slide,
      nav: { title: "Canción", index: 1, total: 5 },
      workspaceName: "Sana",
    });
    expect(s.stageMessage).toBe("");
    expect(s.section).toBeNull();
    expect(s.timer).toBeNull();
    expect(s.nav).toBeNull();
    expect(s.workspaceName).toBe("Sana");
  });
});
