import type { SlideGroup } from "@/lib/live/types";

/**
 * Colores de grupo para la grilla del operador. Cada sección tiene un color fijo
 * para que el ojo encuentre "el coro" sin leer.
 */
export const GROUP_COLORS: Record<SlideGroup, string> = {
  verse: "#7b5cff",
  prechorus: "#5e5ce6",
  chorus: "#ff375f",
  bridge: "#bf5af2",
  intro: "#30d158",
  interlude: "#30d158",
  outro: "#64d2ff",
  tag: "#ffd60a",
  other: "#8e8e93",
  scripture: "#ac8e68",
  title: "#8e8e93",
  announcement: "#64d2ff",
};

/** Colores para encabezados del servicio (Antes del culto, Alabanza, Mensaje…). */
export const HEADER_COLORS = ["#6e4bff", "#30d158", "#bf5af2", "#ff7a59", "#ff375f", "#64d2ff", "#ffd60a", "#8e8e93"];

export function groupColor(group: SlideGroup | undefined): string {
  return GROUP_COLORS[group ?? "other"];
}
