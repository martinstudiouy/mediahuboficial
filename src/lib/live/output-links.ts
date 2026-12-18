"use client";

/**
 * Fase 4 · Enlaces de salida: una TV, otra PC o OBS ven la salida en vivo con un enlace
 * secreto, sin iniciar sesión. La cabina difunde el estado (sin datos internos) por el canal
 * privado de Realtime `out:<token>`; las políticas de la base validan el token y solo dejan
 * difundir a los operadores del espacio. Los archivos los entrega /api/out/media.
 */
import { useEffect, useSyncExternalStore } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { createLiveChannel } from "./channel";
import type { LiveState, OutputOverlay } from "./types";

export type OutputLinkKind = "screen" | "obs";

export interface OutputLink {
  id: string;
  workspace_id: string;
  name: string;
  kind: OutputLinkKind;
  token: string;
  options: Partial<OutputOverlay>;
  created_at: string;
  revoked_at: string | null;
}

interface Snapshot {
  workspaceId: string | null;
  links: OutputLink[];
  /** Dispositivos conectados por token. */
  viewers: Record<string, number>;
  loaded: boolean;
}

let snap: Snapshot = { workspaceId: null, links: [], viewers: {}, loaded: false };
const listeners = new Set<() => void>();
const EMPTY: Snapshot = { workspaceId: null, links: [], viewers: {}, loaded: false };

function set(next: Partial<Snapshot>) {
  snap = { ...snap, ...next };
  listeners.forEach((l) => l());
}

export async function loadOutputLinks(workspaceId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return set({ workspaceId, links: [], loaded: true });
  const { data, error } = await supabase
    .from("output_links")
    .select("id,workspace_id,name,kind,token,options,created_at,revoked_at")
    .eq("workspace_id", workspaceId)
    .is("revoked_at", null)
    .order("created_at", { ascending: true });
  if (error) {
    // Sin conexión o tabla ausente: se mantiene lo último conocido.
    if (snap.workspaceId !== workspaceId) set({ workspaceId, links: [], loaded: true });
    return;
  }
  set({ workspaceId, links: (data ?? []) as OutputLink[], loaded: true });
}

/** Enlaces activos del espacio (se cargan al usarlo por primera vez). */
export function useOutputLinks(workspaceId: string | null | undefined): Snapshot {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snap,
    () => EMPTY,
  );
  useEffect(() => {
    if (workspaceId && (snap.workspaceId !== workspaceId || !snap.loaded)) void loadOutputLinks(workspaceId);
  }, [workspaceId]);
  return value.workspaceId === workspaceId ? value : EMPTY;
}

export type CreateLinkResult = { ok: true; link: OutputLink } | { ok: false; reason: "plan" | "offline" | "error" };

export async function createOutputLink(workspaceId: string, name: string, kind: OutputLinkKind, options: Partial<OutputOverlay>): Promise<CreateLinkResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, reason: "offline" };
  const { data, error } = await supabase
    .from("output_links")
    .insert({ workspace_id: workspaceId, name: name.trim().slice(0, 80), kind, options })
    .select("id,workspace_id,name,kind,token,options,created_at,revoked_at")
    .single();
  if (error || !data) return { ok: false, reason: /row-level security/i.test(error?.message ?? "") ? "plan" : "error" };
  const link = data as OutputLink;
  set({ links: [...snap.links, link] });
  return { ok: true, link };
}

export async function revokeOutputLink(link: OutputLink): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase.from("output_links").update({ revoked_at: new Date().toISOString() }).eq("id", link.id);
  if (error) return false;
  set({ links: snap.links.filter((l) => l.id !== link.id) });
  return true;
}

/** Opciones por defecto de cada tipo de enlace. */
export function defaultOverlay(kind: OutputLinkKind): OutputOverlay {
  return kind === "obs" ? { bg: "transparent", lyrics: "lower", ann: "hide" } : { bg: "normal", lyrics: "normal", ann: "show" };
}

/** Lee las opciones de la dirección (?bg=&lyrics=&ann=), sobre las del tipo de enlace. */
export function overlayFromParams(params: URLSearchParams, kind: OutputLinkKind): OutputOverlay {
  const base = defaultOverlay(kind);
  const bg = params.get("bg");
  const lyrics = params.get("lyrics");
  const ann = params.get("ann");
  return {
    bg: bg === "normal" || bg === "transparent" || bg === "green" || bg === "camera" ? bg : base.bg,
    lyrics: lyrics === "lower" || lyrics === "normal" ? lyrics : base.lyrics,
    ann: ann === "hide" || ann === "show" ? ann : base.ann,
  };
}

/** Dirección para abrir en la TV u OBS. */
export function outputLinkUrl(link: Pick<OutputLink, "kind" | "token" | "options">, origin: string): string {
  const base = defaultOverlay(link.kind);
  const params = new URLSearchParams({ t: link.token });
  const o = link.options ?? {};
  if (o.bg && o.bg !== base.bg) params.set("bg", o.bg);
  if (o.lyrics && o.lyrics !== base.lyrics) params.set("lyrics", o.lyrics);
  if (o.ann && o.ann !== base.ann) params.set("ann", o.ann);
  return `${origin}/${link.kind === "obs" ? "obs" : "out"}?${params.toString()}`;
}

/**
 * Lo que ve un dispositivo externo: sin mensajes del escenario, secciones, temporizador,
 * rotaciones ni la diapositiva siguiente (eso es solo para el equipo).
 */
export function publicLiveState(state: LiveState): LiveState {
  return {
    ...state,
    next: null,
    nav: null,
    stageMessage: "",
    timer: null,
    rotation: null,
    section: null,
    stageShowSection: false,
  };
}

export interface OutPublisher {
  post: (state: LiveState) => void;
  close: () => void;
}

/** Cabina → un enlace. Reenvía el estado cuando se conecta un dispositivo y cuenta los conectados. */
export function createOutPublisher(token: string, getState: () => LiveState): OutPublisher | null {
  const supabase = getSupabase();
  if (!supabase) return null;
  const channel = supabase.channel(`out:${token}`, { config: { private: true, broadcast: { self: false } } });
  let ready = false;
  const send = () => {
    if (ready) void channel.send({ type: "broadcast", event: "live", payload: publicLiveState(getState()) });
  };
  channel.on("presence", { event: "sync" }, () => {
    const count = Object.values(channel.presenceState()).flat().length;
    set({ viewers: { ...snap.viewers, [token]: count } });
  });
  channel.on("presence", { event: "join" }, () => send());
  void supabase.realtime.setAuth().then(() =>
    channel.subscribe((status) => {
      ready = status === "SUBSCRIBED";
      send();
    }),
  );
  // Por si un mensaje se perdió: refresca cada 30 s.
  const timer = setInterval(send, 30_000);
  return {
    post: () => send(),
    close: () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
      const { [token]: _gone, ...rest } = snap.viewers;
      void _gone;
      set({ viewers: rest });
    },
  };
}

/**
 * TV / OBS → recibe el estado de un enlace. Sin nube (modo local) escucha la cabina de este
 * mismo navegador, útil para probar.
 */
export function subscribeOutput(
  token: string,
  meta: { kind: OutputLinkKind; device: string },
  onState: (state: LiveState) => void,
  onStatus: (status: "connecting" | "live" | "denied" | "local") => void,
): () => void {
  const supabase = getSupabase();
  if (!supabase) {
    onStatus("local");
    const bus = createLiveChannel((msg) => {
      if (msg.type === "state") onState(publicLiveState(msg.state));
    });
    bus.post({ type: "hello" });
    return () => bus.close();
  }
  onStatus("connecting");
  const channel = supabase.channel(`out:${token}`, { config: { private: true, broadcast: { self: false }, presence: { key: meta.device } } });
  channel.on("broadcast", { event: "live" }, ({ payload }) => onState(payload as LiveState));
  void supabase.realtime.setAuth().then(() =>
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        onStatus("live");
        void channel.track({ kind: meta.kind, at: new Date().toISOString() });
      } else if (status === "CHANNEL_ERROR") onStatus("denied");
    }),
  );
  return () => void supabase.removeChannel(channel);
}
