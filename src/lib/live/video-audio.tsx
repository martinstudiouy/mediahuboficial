"use client";

/**
 * Sonido de los videos. Solo la ventana de salida (/present) los reproduce con
 * audio: las miniaturas, la vista previa del operador, el escenario y el remoto
 * siguen en silencio para que el sonido no salga dos veces.
 *
 * Los navegadores pueden bloquear la reproducción con sonido hasta que la persona
 * toque la ventana. Si pasa, el video sigue en silencio y la salida muestra un
 * botón para activar el sonido (ver `useAudioBlocked`).
 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

export interface VideoAudio {
  muted: boolean;
  /** 0 a 1. */
  volume: number;
  /** Repetir en bucle (por defecto sí). */
  loop?: boolean;
}

export const DEFAULT_AUDIO: VideoAudio = { muted: false, volume: 1, loop: true };

const Ctx = createContext<VideoAudio | null>(null);

/** Habilita el sonido de los videos dentro (solo en la salida). */
export function VideoAudioProvider({ audio, children }: { audio: VideoAudio; children: ReactNode }) {
  return <Ctx.Provider value={audio}>{children}</Ctx.Provider>;
}

export function useVideoAudio(): VideoAudio | null {
  return useContext(Ctx);
}

// ── Bloqueo del navegador ──
let blocked = false;
let unlockTick = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function reportAudioBlocked(): void {
  if (blocked) return;
  blocked = true;
  emit();
}

/** Llamar desde un toque de la persona: los videos vuelven a intentar con sonido. */
export function unlockAudio(): void {
  blocked = false;
  unlockTick++;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAudioBlocked(): boolean {
  return useSyncExternalStore(subscribe, () => blocked, () => false);
}

/** Cambia cada vez que se desbloquea el sonido (para reintentar la reproducción). */
export function useUnlockTick(): number {
  return useSyncExternalStore(subscribe, () => unlockTick, () => 0);
}
