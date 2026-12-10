import type { SlideGroup } from "@/lib/live/types";

/**
 * Colores de grupo para la grilla del operador. Cada sección tiene un color fijo
 * para que el ojo encuentre "el coro" sin leer.
 */
export const GROUP_COLORS: Record<SlideGroup, string> = {
  verse: "#3d8bff",
  prechorus: "#9b6bff",
  chorus: "#ff3d71",
  bridge: "#ffa51f",
  intro: "#20c9a6",
  interlude: "#20c9a6",
  outro: "#5c6bc0",
  tag: "#c6f432",
  other: "#8a9389",
  scripture: "#d9b26a",
  title: "#8a9389",
  announcement: "#00b8d9",
};

/** Colores para encabezados del servicio (Antes del culto, Alabanza, Mensaje…). */
export const HEADER_COLORS = ["#3d8bff", "#20c9a6", "#c6f432", "#ffa51f", "#ff3d71", "#9b6bff", "#8a9389"];

export function groupColor(group: SlideGroup | undefined): string {
  return GROUP_COLORS[group ?? "other"];
}
