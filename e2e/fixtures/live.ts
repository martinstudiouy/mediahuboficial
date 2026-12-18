import type { BrowserContext } from "@playwright/test";

/** Estado en vivo guardado: una letra al aire y un mensaje interno que no debe salir del equipo. */
const LIVE = {
  slide: { id: "s1", kind: "lyrics", lines: ["Cuán grande es Él", "mi Dios y Rey"], label: "Verso 1", group: "verse" },
  background: { kind: "color", id: "c1", name: "Azul", color: "#1d3b8f" },
  stageMessage: "Mensaje interno",
  updatedAt: Date.now(),
};

export async function seedLive(context: BrowserContext) {
  await context.addInitScript((live) => {
    localStorage.setItem("mediahub-tour-done", "1");
    if (!localStorage.getItem("mediahub-live-state")) localStorage.setItem("mediahub-live-state", JSON.stringify(live));
  }, LIVE);
}

