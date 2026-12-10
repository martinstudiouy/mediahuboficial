"use client";

import { useEffect, useRef, useState } from "react";
import { createLiveBus, LIVE_STORAGE_KEY, readPersistedLiveState, type LiveBus } from "./channel";
import { INITIAL_LIVE, type LiveState, type RemoteCommand } from "./types";

/**
 * Para pantallas sin lógica (salida, escenario, remoto): reciben el estado en vivo
 * del operador y, si hace falta, le mandan comandos. `workspaceId` habilita el canal
 * entre dispositivos cuando la nube está configurada.
 */
export function useLiveReceiver(workspaceId: string | null = null): { state: LiveState; send: (command: RemoteCommand) => void; connected: boolean } {
  const [state, setState] = useState<LiveState>(INITIAL_LIVE);
  const busRef = useRef<LiveBus | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
    setState(readPersistedLiveState());
    const bus = createLiveBus(workspaceId, (msg) => {
      if (msg.type === "state") setState(msg.state);
    });
    busRef.current = bus;
    bus.post({ type: "hello" });
    const onStorage = (e: StorageEvent) => {
      if (e.key === LIVE_STORAGE_KEY) setState(readPersistedLiveState());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      bus.close();
      busRef.current = null;
      window.removeEventListener("storage", onStorage);
    };
  }, [workspaceId]);

  return {
    state,
    send: (command) => busRef.current?.post({ type: "command", command }),
    connected: state.updatedAt > 0,
  };
}
