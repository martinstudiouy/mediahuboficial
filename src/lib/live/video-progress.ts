"use client";

/**
 * Línea de tiempo del video al aire. La ventana de salida (/present) avisa por
 * BroadcastChannel en qué segundo va el video de fondo; la cabina lo muestra y
 * puede pedir saltar a otro punto. Si la salida deja de avisar (se cerró o ya no
 * hay video), la cabina oculta la línea de tiempo.
 */
import { useSyncExternalStore } from "react";

const CHANNEL = "mediahub-video-progress";
/** Sin noticias de la salida por este tiempo ⇒ no hay video al aire. */
const STALE_MS = 2500;

export interface VideoProgress {
  /** Instancia del video en la salida (puede haber dos durante una transición). */
  id: string;
  time: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  /** Momento en que llegó el aviso (reloj local de la cabina). */
  at: number;
}

type Msg =
  | { type: "progress"; id: string; time: number; duration: number; paused: boolean; ended: boolean }
  | { type: "gone"; id: string }
  | { type: "seek"; time: number }
  | { type: "restart" };

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener("message", (e: MessageEvent<Msg>) => onMessage(e.data));
  }
  return channel;
}

// ── Lado cabina ──
let current: VideoProgress | null = null;
let staleTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setCurrent(p: VideoProgress | null) {
  current = p;
  if (staleTimer) clearTimeout(staleTimer);
  if (p) {
    staleTimer = setTimeout(() => setCurrent(null), STALE_MS);
  }
  emit();
}

// ── Lado salida ──
const commandHandlers = new Set<(m: Extract<Msg, { type: "seek" | "restart" }>) => void>();

function onMessage(m: Msg) {
  if (!m || typeof m !== "object") return;
  if (m.type === "progress") setCurrent({ id: m.id, time: m.time, duration: m.duration, paused: m.paused, ended: m.ended, at: Date.now() });
  else if (m.type === "gone") {
    if (current?.id === m.id) setCurrent(null);
  }
  else commandHandlers.forEach((h) => h(m));
}

/** La salida avisa el estado de su video. */
export function reportVideoProgress(id: string, v: HTMLVideoElement): void {
  const duration = Number.isFinite(v.duration) ? v.duration : 0;
  getChannel()?.postMessage({ type: "progress", id, time: v.currentTime, duration, paused: v.paused, ended: v.ended } satisfies Msg);
}

/** La salida avisa que ya no hay video al aire. */
export function reportVideoGone(id: string): void {
  getChannel()?.postMessage({ type: "gone", id } satisfies Msg);
}

/** La salida escucha los pedidos de la cabina (saltar, volver a empezar). */
export function onVideoCommand(handler: (m: { type: "seek"; time: number } | { type: "restart" }) => void): () => void {
  getChannel();
  commandHandlers.add(handler);
  return () => commandHandlers.delete(handler);
}

/** La cabina pide saltar a un segundo del video al aire. */
export function seekLiveVideo(time: number): void {
  getChannel()?.postMessage({ type: "seek", time } satisfies Msg);
  if (current) setCurrent({ ...current, time, ended: false, at: Date.now() });
}

/** La cabina pide volver a reproducir desde el principio. */
export function restartLiveVideo(): void {
  getChannel()?.postMessage({ type: "restart" } satisfies Msg);
  if (current) setCurrent({ ...current, time: 0, ended: false, paused: false, at: Date.now() });
}

const subscribe = (l: () => void) => {
  getChannel();
  listeners.add(l);
  return () => listeners.delete(l);
};

/** En la cabina: el progreso del video al aire, o null si no hay. */
export function useVideoProgress(): VideoProgress | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

/** "1:05" o "1:02:03". */
export function formatVideoTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const total = Math.floor(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
