/**
 * Bus en vivo entre el operador y las ventanas de salida (mismo navegador).
 * BroadcastChannel para los mensajes y localStorage como respaldo si la salida se recarga.
 * El control remoto desde el celular (Fase 2) reutiliza el mismo mensaje sobre Supabase Realtime.
 */
import { INITIAL_LIVE, type LiveMessage, type LiveState } from "./types";

const CHANNEL = "mediahub-live";
const STORAGE_KEY = "mediahub-live-state";

export function createLiveChannel(onMessage: (msg: LiveMessage) => void): { post: (msg: LiveMessage) => void; close: () => void } {
  if (typeof BroadcastChannel === "undefined") {
    return { post: () => undefined, close: () => undefined };
  }
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<LiveMessage>) => onMessage(event.data);
  return {
    post: (msg) => channel.postMessage(msg),
    close: () => channel.close(),
  };
}

export function persistLiveState(state: LiveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // almacenamiento lleno o bloqueado: no es crítico
  }
}

export function readPersistedLiveState(): LiveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...INITIAL_LIVE, ...(JSON.parse(raw) as Partial<LiveState>) };
  } catch {
    // ignora estado corrupto
  }
  return INITIAL_LIVE;
}
