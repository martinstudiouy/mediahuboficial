"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createLiveBus, persistLiveState, readPersistedLiveState, type LiveBus } from "./channel";
import { DEFAULT_KIT, type BrandKitData } from "@/lib/brand/kit";
import { uid } from "@/lib/utils";
import { updateOverlays } from "@/lib/scene/backgrounds";
import { createOutPublisher, loadOutputLinks, useOutputLinks, type OutPublisher } from "./output-links";
import { isCloudConfigured } from "@/lib/supabase/client";
import { DEFAULT_TRANSITION, mergeTransition, type TransitionSpec } from "./transitions";
import { INITIAL_LIVE, type Background, type CountdownState, type LiveState, type LowerThirdContent, type PlacedSticker, type RemoteCommand, type RemoteRequest, type Slide } from "./types";

type Pointer = { itemId: string | null; index: number };

interface LiveValue {
  state: LiveState;
  /** Identificador del ítem y la diapositiva al aire, para resaltar en la grilla. */
  pointer: Pointer;
  goLive: (slide: Slide, pointer?: Pointer, context?: { next?: Slide | null; nav?: LiveState["nav"] }) => void;
  toggleBlackout: () => void;
  toggleLogo: () => void;
  toggleClear: () => void;
  clearAll: () => void;
  setBackground: (bg: Background | null) => void;
  setStageMessage: (text: string) => void;
  setSection: (section: LiveState["section"]) => void;
  setStageShowSection: (show: boolean) => void;
  /** Cambia la transición global (se recuerda en este equipo). */
  setTransition: (spec: TransitionSpec) => void;
  startTimer: (seconds: number, label: string) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  /** Cuenta regresiva proyectada. */
  startCountdown: (opts: { seconds: number; template: string; title: string; doneText: string }) => void;
  updateCountdown: (patch: Partial<Pick<CountdownState, "template" | "title" | "doneText">>) => void;
  pauseCountdown: () => void;
  resumeCountdown: () => void;
  stopCountdown: () => void;
  /** Stickers sobre la salida. */
  setStickers: (stickers: PlacedSticker[]) => void;
  /** Muestra un tercio inferior (se oculta solo a los `autoHideSec` segundos si es > 0). */
  showLowerThird: (content: LowerThirdContent, autoHideSec?: number) => void;
  hideLowerThird: () => void;
  /** Sonido de los videos en la salida (se recuerda en este equipo). */
  setAudio: (audio: LiveState["audio"]) => void;
  startRotation: (deck: { id: string; name: string; intervalSec: number }, slides: Slide[]) => void;
  stopRotation: () => void;
  /** El operador registra cómo responder a "siguiente/anterior" del control remoto. */
  setCommandHandler: (handler: ((cmd: RemoteCommand) => void) | null) => void;
  /** Si la página Presentar no está abierta, alguien más atiende siguiente/anterior y proyectar desde el remoto. */
  setFallbackCommandHandler: (handler: ((cmd: RemoteCommand) => void) | null) => void;
  /** La cabina contesta los pedidos del control remoto (servicio, canciones, Biblia, fondos). */
  setRequestHandler: (handler: ((req: RemoteRequest) => Promise<unknown>) | null) => void;
}

const LiveContext = createContext<LiveValue | null>(null);

export function LiveProvider({
  children,
  watermark,
  workspaceName,
  workspaceId,
  transitionsAdvanced = false,
  brand = DEFAULT_KIT,
}: {
  children: ReactNode;
  /** Kit de marca del espacio; su transición es la general por defecto. */
  brand?: BrandKitData;
  transitionsAdvanced?: boolean;
  watermark: boolean;
  workspaceName: string;
  workspaceId: string;
}) {
  const [state, setState] = useState<LiveState>(INITIAL_LIVE);
  const [pointer, setPointer] = useState<Pointer>({ itemId: null, index: -1 });
  const stateRef = useRef(state);
  const busRef = useRef<LiveBus | null>(null);
  const handlerRef = useRef<((cmd: RemoteCommand) => void) | null>(null);
  const requestRef = useRef<((req: RemoteRequest) => Promise<unknown>) | null>(null);
  const fallbackRef = useRef<((cmd: RemoteCommand) => void) | null>(null);
  const rotationRef = useRef<{ slides: Slide[]; timer: ReturnType<typeof setInterval> } | null>(null);
  const commandRef = useRef<(cmd: RemoteCommand) => void>(() => undefined);
  const outRef = useRef<OutPublisher[]>([]);

  const publish = useCallback((updater: (s: LiveState) => LiveState) => {
    const updated = updater(stateRef.current);
    if (updated === stateRef.current) return; // sin cambios: no hace falta avisar a las salidas
    const next = { ...updated, updatedAt: Date.now() };
    stateRef.current = next;
    setState(next);
    persistLiveState(next);
    busRef.current?.post({ type: "state", state: next });
    for (const out of outRef.current) out.post(next);
  }, []);

  useEffect(() => {
    const persisted = readPersistedLiveState();
    // Una rotación no sobrevive a la recarga: su reloj vive en esta ventana.
    const restored = { ...persisted, rotation: null, audio: readAudioPref() ?? persisted.audio ?? INITIAL_LIVE.audio, transition: readTransitionPref() ?? persisted.brand?.transition ?? DEFAULT_TRANSITION };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
    setState(restored);
    stateRef.current = restored;
    const bus = createLiveBus(workspaceId, (msg) => {
      // Una salida, escenario o remoto nuevo pide el estado actual.
      if (msg.type === "hello") bus.post({ type: "state", state: stateRef.current });
      if (msg.type === "command") commandRef.current(msg.command);
      if (msg.type === "request" && requestRef.current) {
        const { id } = msg;
        void requestRef.current(msg.request)
          .then((data) => bus.post({ type: "response", id, data }))
          .catch(() => bus.post({ type: "response", id, data: null }));
      }
    });
    busRef.current = bus;
    bus.post({ type: "state", state: restored });
    return () => {
      bus.close();
      busRef.current = null;
    };
  }, [workspaceId]);

  // Enlaces de salida (TV, otra PC, OBS): un canal por enlace activo del espacio.
  const { links } = useOutputLinks(workspaceId);
  const tokens = links.map((l) => l.token).join(",");
  // Otro operador pudo crear o revocar enlaces: se revisa cada minuto.
  useEffect(() => {
    if (!isCloudConfigured || !workspaceId) return;
    const id = setInterval(() => void loadOutputLinks(workspaceId), 60_000);
    return () => clearInterval(id);
  }, [workspaceId]);
  useEffect(() => {
    if (!tokens) return;
    const pubs = tokens
      .split(",")
      .map((token) => createOutPublisher(token, () => stateRef.current))
      .filter((p): p is OutPublisher => p !== null);
    outRef.current = pubs;
    return () => {
      pubs.forEach((p) => p.close());
      outRef.current = [];
    };
  }, [tokens]);

  // Tercio inferior con tiempo: se oculta solo (si sigue siendo el mismo).
  const ltId = state.lowerThird?.id;
  const ltHideAt = state.lowerThird?.hideAt ?? null;
  useEffect(() => {
    if (!ltId || !ltHideAt) return;
    const t = setTimeout(() => publish((s) => (s.lowerThird?.id === ltId ? { ...s, lowerThird: null } : s)), Math.max(0, ltHideAt - Date.now()));
    return () => clearTimeout(t);
  }, [ltId, ltHideAt, publish]);

  // Marca de agua y nombre del espacio siguen al plan/espacio activo.
  useEffect(() => {
    publish((s) => ({ ...s, watermark, workspaceName }));
  }, [watermark, workspaceName, publish]);

  useEffect(() => {
    publish((s) => (s.transitionsAdvanced === transitionsAdvanced ? s : { ...s, transitionsAdvanced }));
  }, [transitionsAdvanced, publish]);

  // El kit cambió (en este equipo o en otro): la salida lo toma al instante.
  // Si cambió la transición del kit, pasa a ser la general (y se olvida la elegida a mano).
  const brandKey = JSON.stringify(brand);
  useEffect(() => {
    const kit = JSON.parse(brandKey) as BrandKitData;
    publish((s) => {
      if (JSON.stringify(s.brand) === brandKey) return s;
      const transitionChanged = JSON.stringify(s.brand.transition) !== JSON.stringify(kit.transition);
      if (transitionChanged && s.updatedAt > 0) clearTransitionPref();
      return { ...s, brand: kit, transition: transitionChanged ? kit.transition : s.transition };
    });
  }, [brandKey, publish]);

  const stopRotationTimer = useCallback(() => {
    if (rotationRef.current) clearInterval(rotationRef.current.timer);
    rotationRef.current = null;
  }, []);

  useEffect(() => stopRotationTimer, [stopRotationTimer]);

  const value = useMemo<LiveValue>(() => {
    const goLive: LiveValue["goLive"] = (slide, p, context) => {
      stopRotationTimer();
      if (p) setPointer(p);
      publish((s) => ({
        ...s,
        slide,
        next: context?.next ?? null,
        nav: context?.nav ?? null,
        rotation: null,
        clearText: false,
        logo: false,
        blackout: false,
      }));
    };
    const showRotation = (index: number) => {
      const rot = rotationRef.current;
      const st = stateRef.current.rotation;
      if (!rot || !st) return;
      const i = ((index % rot.slides.length) + rot.slides.length) % rot.slides.length;
      publish((s) => ({
        ...s,
        slide: rot.slides[i],
        next: rot.slides[(i + 1) % rot.slides.length],
        nav: { title: st.name, index: i, total: rot.slides.length },
        rotation: s.rotation ? { ...s.rotation, index: i } : null,
        clearText: false,
        logo: false,
        blackout: false,
      }));
    };
    const timerRemaining = (s: LiveState) =>
      s.timer ? (s.timer.endsAt !== null ? Math.max(0, Math.round((s.timer.endsAt - Date.now()) / 1000)) : s.timer.remainingSec) : 0;

    return {
      state,
      pointer,
      goLive,
      toggleBlackout: () => publish((s) => ({ ...s, blackout: !s.blackout })),
      toggleLogo: () => publish((s) => ({ ...s, logo: !s.logo, blackout: false })),
      toggleClear: () => publish((s) => ({ ...s, clearText: !s.clearText })),
      clearAll: () => {
        stopRotationTimer();
        setPointer({ itemId: null, index: -1 });
        publish((s) => ({ ...s, slide: null, next: null, nav: null, rotation: null, background: null, blackout: false, logo: false, clearText: false, countdown: null, stickers: [], lowerThird: null }));
      },
      setBackground: (background) => publish((s) => ({ ...s, background, blackout: false })),
      setStageMessage: (stageMessage) => publish((s) => ({ ...s, stageMessage })),
      setSection: (section) =>
        publish((s) => (s.section?.title === section?.title && s.section?.color === section?.color ? s : { ...s, section })),
      setStageShowSection: (stageShowSection) => publish((s) => ({ ...s, stageShowSection })),
      setTransition: (transition) => {
        try {
          localStorage.setItem(TRANSITION_PREF_KEY, JSON.stringify(transition));
        } catch {
          // sin almacenamiento: vale solo para esta sesión
        }
        publish((s) => ({ ...s, transition }));
      },
      startTimer: (seconds, label) =>
        publish((s) => ({ ...s, timer: { label, durationSec: seconds, endsAt: Date.now() + seconds * 1000, remainingSec: seconds } })),
      pauseTimer: () => publish((s) => (s.timer ? { ...s, timer: { ...s.timer, endsAt: null, remainingSec: timerRemaining(s) } } : s)),
      resumeTimer: () =>
        publish((s) => (s.timer && s.timer.endsAt === null ? { ...s, timer: { ...s.timer, endsAt: Date.now() + s.timer.remainingSec * 1000 } } : s)),
      resetTimer: () => publish((s) => ({ ...s, timer: null })),
      startCountdown: ({ seconds, template, title, doneText }) =>
        publish((s) => ({ ...s, blackout: false, countdown: { template, title, doneText, durationSec: seconds, endsAt: Date.now() + seconds * 1000, remainingSec: seconds } })),
      updateCountdown: (patch) => publish((s) => (s.countdown ? { ...s, countdown: { ...s.countdown, ...patch } } : s)),
      pauseCountdown: () =>
        publish((s) =>
          s.countdown && s.countdown.endsAt !== null
            ? { ...s, countdown: { ...s.countdown, endsAt: null, remainingSec: Math.max(0, Math.ceil((s.countdown.endsAt - Date.now()) / 1000)) } }
            : s,
        ),
      resumeCountdown: () =>
        publish((s) => (s.countdown && s.countdown.endsAt === null ? { ...s, countdown: { ...s.countdown, endsAt: Date.now() + s.countdown.remainingSec * 1000 } } : s)),
      stopCountdown: () => publish((s) => ({ ...s, countdown: null })),
      setStickers: (stickers) => publish((s) => ({ ...s, stickers })),
      showLowerThird: (content, autoHideSec = 0) =>
        publish((s) => ({
          ...s,
          blackout: false,
          lowerThird: { ...content, id: uid(), hideAt: autoHideSec > 0 ? Date.now() + autoHideSec * 1000 : null },
        })),
      hideLowerThird: () => publish((s) => (s.lowerThird ? { ...s, lowerThird: null } : s)),
      setAudio: (audio) => {
        try {
          localStorage.setItem(AUDIO_PREF_KEY, JSON.stringify(audio));
        } catch {
          // sin almacenamiento: vale solo para esta sesión
        }
        publish((s) => ({ ...s, audio }));
      },
      startRotation: (deck, slides) => {
        if (slides.length === 0) return;
        stopRotationTimer();
        setPointer({ itemId: null, index: -1 });
        publish((s) => ({ ...s, rotation: { deckId: deck.id, name: deck.name, intervalSec: deck.intervalSec, index: 0, total: slides.length } }));
        const timer = setInterval(() => showRotation((stateRef.current.rotation?.index ?? 0) + 1), Math.max(2, deck.intervalSec) * 1000);
        rotationRef.current = { slides, timer };
        showRotation(0);
      },
      stopRotation: () => {
        stopRotationTimer();
        publish((s) => ({ ...s, rotation: null }));
      },
      setCommandHandler: (handler) => {
        handlerRef.current = handler;
      },
      setRequestHandler: (handler) => {
        requestRef.current = handler;
      },
      setFallbackCommandHandler: (handler) => {
        fallbackRef.current = handler;
      },
    };
  }, [state, pointer, publish, stopRotationTimer]);

  // Comandos del control remoto: el operador maneja siguiente/anterior; el resto, aquí.
  useEffect(() => {
    commandRef.current = (cmd) => {
      if (cmd.action === "black") return value.toggleBlackout();
      if (cmd.action === "logo") return value.toggleLogo();
      if (cmd.action === "clearText") return value.toggleClear();
      if (cmd.action === "clearAll") return value.clearAll();
      if (cmd.action === "background") {
        // Igual que en la escena: cambia la base y conserva las animaciones de encima.
        const bg = stateRef.current.background;
        const next = cmd.background;
        if (next && next.kind !== "layers" && bg?.kind === "layers") return value.setBackground(updateOverlays({ ...bg, base: next }, bg.overlays));
        return value.setBackground(next);
      }
      const rot = rotationRef.current;
      if (rot && stateRef.current.rotation && (cmd.action === "next" || cmd.action === "prev")) {
        const i = stateRef.current.rotation.index + (cmd.action === "next" ? 1 : -1);
        const n = rot.slides.length;
        const idx = ((i % n) + n) % n;
        publish((s) => ({
          ...s,
          slide: rot.slides[idx],
          next: rot.slides[(idx + 1) % n],
          nav: s.nav ? { ...s.nav, index: idx } : s.nav,
          rotation: s.rotation ? { ...s.rotation, index: idx } : null,
        }));
        return;
      }
      if (handlerRef.current) handlerRef.current(cmd);
      else fallbackRef.current?.(cmd);
    };
  }, [value, publish]);

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

const TRANSITION_PREF_KEY = "mediahub-transition";
const AUDIO_PREF_KEY = "mediahub-video-audio";

export function readAudioPref(): LiveState["audio"] | null {
  try {
    const raw = localStorage.getItem(AUDIO_PREF_KEY);
    if (!raw) return null;
    const a = JSON.parse(raw) as Partial<LiveState["audio"]>;
    return { muted: !!a.muted, volume: typeof a.volume === "number" ? Math.max(0, Math.min(1, a.volume)) : 1, loop: a.loop !== false };
  } catch {
    return null;
  }
}

function readTransitionPref(): TransitionSpec | null {
  try {
    const raw = localStorage.getItem(TRANSITION_PREF_KEY);
    return raw ? mergeTransition(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function clearTransitionPref(): void {
  try {
    localStorage.removeItem(TRANSITION_PREF_KEY);
  } catch {
    // nada que borrar
  }
}

export function useLive(): LiveValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive fuera de LiveProvider");
  return ctx;
}

/** Segundos restantes de un temporizador (se recalcula con el reloj de quien lo muestra). */
export function timerRemaining(timer: LiveState["timer"], now = Date.now()): number {
  if (!timer) return 0;
  return timer.endsAt !== null ? Math.max(0, Math.round((timer.endsAt - now) / 1000)) : timer.remainingSec;
}
