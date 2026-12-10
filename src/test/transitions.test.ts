import { describe, expect, it } from "vitest";
import type { ServiceItem } from "@/lib/db/types";
import {
  cleanOverride,
  DEFAULT_TRANSITION,
  effectiveTransition,
  mergeTransition,
} from "@/lib/live/transitions";
import type { Slide } from "@/lib/live/types";
import { withTransitions } from "@/lib/services/slides";
import { moveServiceItems, sectionRange } from "@/components/services/playlist";

describe("transiciones", () => {
  it("el nivel más específico gana", () => {
    const spec = mergeTransition({ kind: "dissolve", duration: 1 }, { kind: "push" }, { duration: 0.3 });
    expect(spec).toEqual({ ...DEFAULT_TRANSITION, kind: "push", duration: 0.3 });
  });

  it("limpia valores inválidos y acota la duración a 0–2 s", () => {
    expect(cleanOverride({ kind: "nope" as never, duration: 9 })).toEqual({ duration: 2 });
    expect(cleanOverride({})).toBeUndefined();
    expect(cleanOverride({ duration: -1 })).toEqual({ duration: 0 });
  });

  it("sin plan avanzado, las transiciones con movimiento pasan a fundido y el texto no se anima", () => {
    const spec = mergeTransition({ kind: "zoom", text: "words" });
    expect(effectiveTransition(spec, { advanced: false, reducedMotion: false })).toMatchObject({ kind: "fade", text: "none" });
    expect(effectiveTransition(mergeTransition({ kind: "through-black" }), { advanced: false, reducedMotion: false }).kind).toBe("through-black");
    expect(effectiveTransition(spec, { advanced: true, reducedMotion: false })).toMatchObject({ kind: "zoom", text: "words" });
  });

  it("con reducir movimiento todo es un fundido corto (el corte sigue siendo corte)", () => {
    const fx = effectiveTransition(mergeTransition({ kind: "push", duration: 1.5, text: "typewriter" }), { advanced: true, reducedMotion: true });
    expect(fx).toEqual({ kind: "fade", duration: 0.2, easing: "ease-out", text: "none" });
    expect(effectiveTransition(mergeTransition({ kind: "cut" }), { advanced: true, reducedMotion: true }).kind).toBe("cut");
  });

  it("aplica la transición del ítem y la de cada diapositiva", () => {
    const item: ServiceItem = {
      id: "it",
      kind: "title",
      title: "Hola",
      subtitle: "",
      duration_sec: 0,
      transition: { kind: "dissolve", duration: 1 },
      slide_transitions: { "it:1": { kind: "wipe" } },
    };
    const slides: Slide[] = [
      { id: "it:0", kind: "title", lines: ["a"] },
      { id: "it:1", kind: "title", lines: ["b"] },
    ];
    const out = withTransitions(item, slides);
    expect(out[0].transition).toEqual({ kind: "dissolve", duration: 1 });
    expect(out[1].transition).toEqual({ kind: "wipe", duration: 1 });
    // Sin ajustes, devuelve las mismas diapositivas.
    expect(withTransitions({ ...item, transition: undefined, slide_transitions: undefined }, slides)).toBe(slides);
  });
});

describe("secciones del servicio", () => {
  const items: ServiceItem[] = [
    { id: "h1", kind: "header", title: "A", color: "#f00", duration_sec: 0 },
    { id: "a", kind: "note", text: "1", duration_sec: 0 },
    { id: "h2", kind: "header", title: "B", color: "#0f0", duration_sec: 0 },
    { id: "b", kind: "note", text: "2", duration_sec: 0 },
    { id: "c", kind: "note", text: "3", duration_sec: 0 },
  ];

  it("el rango de una sección llega hasta el próximo encabezado", () => {
    expect(sectionRange(items, 0)).toEqual([0, 2]);
    expect(sectionRange(items, 2)).toEqual([2, 5]);
  });

  it("mover un encabezado mueve la sección entera", () => {
    const moved = moveServiceItems(items, "h2", "h1");
    expect(moved.map((i) => i.id)).toEqual(["h2", "b", "c", "h1", "a"]);
  });
});
