/**
 * Bus en vivo entre el operador y las demás pantallas.
 * - Mismo navegador (salida, escenario, remoto en otra pestaña): BroadcastChannel,
 *   con localStorage como respaldo si una ventana se recarga.
 * - Otro dispositivo (control remoto desde el celular, escenario en otra PC): el mismo
 *   mensaje viaja por Supabase Realtime en el canal del espacio, si la nube está configurada.
 */
import { getSupabase } from "@/lib/supabase/client";
import { normalizeKit } from "@/lib/brand/kit";
import { INITIAL_LIVE, type LiveMessage, type LiveState } from "./types";

const CHANNEL = "mediahub-live";
const STORAGE_KEY = "mediahub-live-state";

export interface LiveBus {
  post: (msg: LiveMessage) => void;
  close: () => void;
}

export function createLiveChannel(onMessage: (msg: LiveMessage) => void): LiveBus {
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

/** Canal entre dispositivos. Devuelve null en modo local (sin Supabase). */
export function createRemoteChannel(workspaceId: string, onMessage: (msg: LiveMessage) => void): LiveBus | null {
  const supabase = getSupabase();
  if (!supabase || !workspaceId) return null;
  // Canal privado: Realtime valida con RLS (realtime.messages) que el usuario sea miembro del espacio.
  const channel = supabase.channel(`live:${workspaceId}`, { config: { private: true, broadcast: { self: false } } });
  channel.on("broadcast", { event: "live" }, ({ payload }) => onMessage(payload as LiveMessage));
  void supabase.realtime.setAuth().then(() => channel.subscribe());
  return {
    post: (msg) => void channel.send({ type: "broadcast", event: "live", payload: msg }),
    close: () => void supabase.removeChannel(channel),
  };
}

/** Une ambos buses: lo que se publica sale por los dos. */
export function createLiveBus(workspaceId: string | null, onMessage: (msg: LiveMessage) => void): LiveBus {
  const local = createLiveChannel(onMessage);
  const remote = workspaceId ? createRemoteChannel(workspaceId, onMessage) : null;
  return {
    post: (msg) => {
      local.post(msg);
      remote?.post(msg);
    },
    close: () => {
      local.close();
      remote?.close();
    },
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
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LiveState>;
      return { ...INITIAL_LIVE, ...parsed, brand: normalizeKit(parsed.brand) };
    }
  } catch {
    // ignora estado corrupto
  }
  return INITIAL_LIVE;
}

export const LIVE_STORAGE_KEY = STORAGE_KEY;
