"use client";

import { useEffect, useRef, useState } from "react";
import { createLiveBus, LIVE_STORAGE_KEY, readPersistedLiveState, type LiveBus } from "./channel";
import { INITIAL_LIVE, type LiveState, type RemoteCommand, type RemoteRequest } from "./types";
import { uid } from "@/lib/utils";

/**
 * Para pantallas sin lógica (salida, escenario, remoto): reciben el estado en vivo
 * del operador y, si hace falta, le mandan comandos. `workspaceId` habilita el canal
 * entre dispositivos cuando la nube está configurada.
 */
export function useLiveReceiver(
  workspaceId: string | null = null,
  /** El control remoto pregunta cada 10 s si la cabina sigue abierta. */
  heartbeat = false,
): {
  state: LiveState;
  send: (command: RemoteCommand) => void;
  /** Pide datos a la cabina (control remoto). Rechaza si la cabina no contesta a tiempo. */
  request: <T>(req: RemoteRequest, timeoutMs?: number) => Promise<T>;
  connected: boolean;
  /** La cabina contestó hace poco (no solo estado guardado de antes). */
  cabinAlive: boolean;
} {
  const [state, setState] = useState<LiveState>(INITIAL_LIVE);
  const busRef = useRef<LiveBus | null>(null);
  const pendingRef = useRef(new Map<string, (data: unknown) => void>());
  const [lastHeard, setLastHeard] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
    setState(readPersistedLiveState());
    const bus = createLiveBus(workspaceId, (msg) => {
      if (msg.type === "state") {
        setState(msg.state);
        setLastHeard(Date.now());
      }
      if (msg.type === "response") {
        const done = pendingRef.current.get(msg.id);
        if (done) {
          pendingRef.current.delete(msg.id);
          done(msg.data);
        }
      }
    });
    busRef.current = bus;
    bus.post({ type: "hello" });
    const onStorage = (e: StorageEvent) => {
      if (e.key === LIVE_STORAGE_KEY) setState(readPersistedLiveState());
    };
    window.addEventListener("storage", onStorage);
    const beat = heartbeat
      ? setInterval(() => {
          bus.post({ type: "hello" });
          setNow(Date.now());
        }, 10_000)
      : null;
    return () => {
      if (beat) clearInterval(beat);
      bus.close();
      busRef.current = null;
      window.removeEventListener("storage", onStorage);
    };
  }, [workspaceId, heartbeat]);

  return {
    state,
    send: (command) => busRef.current?.post({ type: "command", command }),
    request: <T,>(req: RemoteRequest, timeoutMs = 8000) =>
      new Promise<T>((resolve, reject) => {
        const bus = busRef.current;
        if (!bus) return reject(new Error("offline"));
        const id = uid();
        const timer = setTimeout(() => {
          pendingRef.current.delete(id);
          reject(new Error("timeout"));
        }, timeoutMs);
        pendingRef.current.set(id, (data) => {
          clearTimeout(timer);
          if (data === null) reject(new Error("failed"));
          else resolve(data as T);
        });
        bus.post({ type: "request", id, request: req });
      }),
    connected: state.updatedAt > 0,
    cabinAlive: lastHeard > 0 && (now === 0 || now - lastHeard < 25_000),
  };
}
