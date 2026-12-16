/**
 * Plantillas de cuenta regresiva proyectada. Cada plantilla decide cómo se ve el
 * reloj; el fondo es el que esté en vivo (o el de la plantilla si trae uno).
 */
import type { CountdownState } from "@/lib/live/types";

export interface CountdownTemplate {
  id: string;
  /** "full": ocupa la pantalla. "corner": insignia chica que convive con las letras. */
  mode: "full" | "corner";
  /** Estilo visual. */
  look: "classic" | "ring" | "digits" | "minimal" | "bar" | "pill" | "glass";
  /** Fondo sugerido (CSS); si falta se usa el fondo en vivo. */
  background?: string;
}

export const COUNTDOWN_TEMPLATES: CountdownTemplate[] = [
  { id: "worship", mode: "full", look: "classic", background: "radial-gradient(120% 90% at 50% 110%, #6E4BFF 0%, #2a1a6b 35%, #0B0A10 75%)" },
  { id: "ring", mode: "full", look: "ring" },
  { id: "digits", mode: "full", look: "digits", background: "linear-gradient(160deg, #0B0A10 0%, #1E1C2A 60%, #3a1d2e 100%)" },
  { id: "minimal", mode: "full", look: "minimal" },
  { id: "bar", mode: "full", look: "bar" },
  { id: "sunrise", mode: "full", look: "pill", background: "linear-gradient(180deg, #120509 0%, #5a1a2e 55%, #FF7A59 120%)" },
  { id: "corner", mode: "corner", look: "glass" },
  { id: "cornerPill", mode: "corner", look: "pill" },
];

export function countdownTemplate(id: string): CountdownTemplate {
  return COUNTDOWN_TEMPLATES.find((t) => t.id === id) ?? COUNTDOWN_TEMPLATES[0];
}

/** Segundos que faltan (con el reloj de quien lo dibuja). */
export function countdownRemaining(c: CountdownState | null, now = Date.now()): number {
  if (!c) return 0;
  return c.endsAt !== null ? Math.max(0, Math.ceil((c.endsAt - now) / 1000)) : c.remainingSec;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}

/** Minutos hasta una hora del día ("10:30") desde ahora; si ya pasó, al día siguiente. */
export function secondsUntil(hhmm: string, now = new Date()): number | null {
  const m = hhmm.trim().match(/^(\d{1,2})[:.h](\d{2})$/);
  if (!m) return null;
  const target = new Date(now);
  target.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return Math.round((target.getTime() - now.getTime()) / 1000);
}
