"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createLiveChannel, persistLiveState, readPersistedLiveState } from "./channel";
import { INITIAL_LIVE, type LiveState, type Slide } from "./types";

interface LiveValue {
  state: LiveState;
  /** Identificador del ítem y la diapositiva al aire, para resaltar en la grilla. */
  pointer: { itemId: string | null; index: number };
  goLive: (slide: Slide, pointer?: { itemId: string | null; index: number }) => void;
  toggleBlackout: () => void;
  toggleLogo: () => void;
  toggleClear: () => void;
  clearAll: () => void;
}

const LiveContext = createContext<LiveValue | null>(null);

export function LiveProvider({
  children,
  watermark,
  workspaceName,
}: {
  children: ReactNode;
  watermark: boolean;
  workspaceName: string;
}) {
  const [state, setState] = useState<LiveState>(INITIAL_LIVE);
  const [pointer, setPointer] = useState<{ itemId: string | null; index: number }>({ itemId: null, index: -1 });
  const stateRef = useRef(state);
  const channelRef = useRef<ReturnType<typeof createLiveChannel> | null>(null);

  useEffect(() => {
    const persisted = readPersistedLiveState();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
    setState(persisted);
    stateRef.current = persisted;
    const channel = createLiveChannel((msg) => {
      // Una salida nueva pide el estado actual.
      if (msg.type === "hello") channel.post({ type: "state", state: stateRef.current });
    });
    channelRef.current = channel;
    return () => channel.close();
  }, []);

  const publish = useCallback((updater: (s: LiveState) => LiveState) => {
    const next = { ...updater(stateRef.current), updatedAt: Date.now() };
    stateRef.current = next;
    setState(next);
    persistLiveState(next);
    channelRef.current?.post({ type: "state", state: next });
  }, []);

  // Marca de agua y nombre del espacio siguen al plan/espacio activo.
  useEffect(() => {
    publish((s) => ({ ...s, watermark, workspaceName }));
  }, [watermark, workspaceName, publish]);

  const value = useMemo<LiveValue>(
    () => ({
      state,
      pointer,
      goLive: (slide, p) => {
        if (p) setPointer(p);
        publish((s) => ({ ...s, slide, clearText: false, logo: false, blackout: false }));
      },
      toggleBlackout: () => publish((s) => ({ ...s, blackout: !s.blackout })),
      toggleLogo: () => publish((s) => ({ ...s, logo: !s.logo, blackout: false })),
      toggleClear: () => publish((s) => ({ ...s, clearText: !s.clearText })),
      clearAll: () => {
        setPointer({ itemId: null, index: -1 });
        publish((s) => ({ ...s, slide: null, blackout: false, logo: false, clearText: false }));
      },
    }),
    [state, pointer, publish],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive(): LiveValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive fuera de LiveProvider");
  return ctx;
}
