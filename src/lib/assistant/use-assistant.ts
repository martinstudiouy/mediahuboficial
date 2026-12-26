"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/auth-provider";
import { useImportedVersions } from "@/lib/bible/imported";
import { getDB } from "@/lib/db/database";
import { usePrefs } from "@/lib/db/hooks";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { hasFeature } from "@/lib/plans";
import { useCurrentService } from "@/lib/services/current";
import { getSupabase } from "@/lib/supabase/client";
import { uid } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";
import { AssistantError, closeOpenTools, runTurn } from "./agent";
import { runTool, type ActionCard, type ExecutorContext, type LyricSource } from "./executor";
import { numberedText, sourceLines } from "./lyrics";
import { searchManual, type ManualTopic } from "./manual";
import { PAGES, TARGETS, type PageId, type TargetId } from "./places";
import type { AssistantErrorCode, ChatMessage } from "./protocol";

export type ChatPart = { kind: "text"; text: string } | { kind: "card"; card: ActionCard; undone?: boolean } | { kind: "topics"; topics: ManualTopic[] };

export interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  parts: ChatPart[];
  /** Aviso al pie (error, detenido…). */
  notice?: { key: MessageKey; retry?: boolean };
}

/** Por qué el panel contesta con la guía en vez de con IA. */
export type LocalReason = "plan" | "local" | "offline" | "not_configured" | "quota";

export interface Spotlight {
  target: TargetId;
  note: string;
}

/** Desde cuántas líneas un mensaje se toma como letra pegada. */
const PASTE_LINES = 6;

/** Las pruebas e2e corren sin nube y simulan la API: esto deja probar la charla. El servidor controla igual. */
const FORCE_KEY = "mediahub-assistant-force";

const STATUS_KEYS: Record<string, MessageKey> = {
  search_lyrics: "ai.st.lyrics",
  read_lyrics: "ai.st.lyrics",
  web_search: "ai.st.web",
  search_library: "ai.st.library",
  read_song: "ai.st.library",
  save_song: "ai.st.saving",
  bible_lookup: "ai.st.bible",
  bible_search: "ai.st.bible",
  add_scripture: "ai.st.bible",
  read_service: "ai.st.service",
  create_service: "ai.st.service",
  add_service_item: "ai.st.service",
  add_song_to_service: "ai.st.service",
  move_service_item: "ai.st.service",
  remove_service_item: "ai.st.service",
  check_status: "ai.st.status",
};

const LOCAL_CODES: Partial<Record<AssistantErrorCode, LocalReason>> = { plan: "plan", quota: "quota", not_configured: "not_configured" };
const ERROR_KEYS: Partial<Record<AssistantErrorCode, MessageKey>> = {
  busy: "ai.err.busy",
  rate: "ai.err.busy",
  offline: "ai.err.offline",
  too_long: "ai.err.too_long",
  unauthorized: "ai.err.unauthorized",
};

const CONTINUE = "La respuesta se cortó. Seguí desde donde quedaste, sin repetir lo que ya hiciste.";

const waitFor = async (selector: string): Promise<HTMLElement | null> => {
  for (let i = 0; i < 25; i++) {
    // Puede haber dos (celular y escritorio): vale el que se ve.
    for (const el of document.querySelectorAll<HTMLElement>(selector)) if (el.getClientRects().length) return el;
    await new Promise((r) => setTimeout(r, 120));
  }
  return null;
};

export function useAssistant() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { mode } = useAuth();
  const { current, plan, role, canEdit, canOperate } = useWorkspace();
  const wsId = current?.id ?? "";
  const [prefs, setPrefs] = usePrefs(wsId);
  const importedBibles = useImportedVersions(wsId);
  const { addItem, setCurrent } = useCurrentService(wsId);
  const live = useLive();

  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<MessageKey | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const [blocked, setBlocked] = useState<LocalReason | null>(null);
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const [online, setOnline] = useState(true);
  const [forced, setForced] = useState(false);

  const history = useRef<ChatMessage[]>([]);
  const [sources] = useState(() => new Map<string, LyricSource>());
  const abort = useRef<AbortController | null>(null);
  const retryText = useRef("");

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lee una marca de este navegador al montar
    setForced(localStorage.getItem(FORCE_KEY) === "1");
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      abort.current?.abort();
    };
  }, []);

  const local: LocalReason | null = !online ? "offline" : forced ? blocked : mode === "local" ? "local" : !hasFeature(plan, "ai_basic") ? "plan" : blocked === "plan" ? null : blocked;

  const openPage = useCallback((page: PageId, songId?: string) => router.push(songId ? `${PAGES.letras}?id=${songId}` : PAGES[page]), [router]);

  const showMe = useCallback(
    async (target: TargetId, note: string): Promise<boolean> => {
      const place = TARGETS[target];
      if ("page" in place && window.location.pathname !== PAGES[place.page]) router.push(PAGES[place.page]);
      if (!(await waitFor(place.selector))) return false;
      setSpotlight({ target, note });
      return true;
    },
    [router],
  );

  /** Agrega o cambia lo último que contestó el asistente. */
  const patchLast = useCallback((change: (e: ChatEntry) => ChatEntry) => setEntries((list) => list.map((e, i) => (i === list.length - 1 && e.role === "assistant" ? change(e) : e))), []);

  // Las herramientas leen el estado del momento en que corren, no el de cuando empezó el pedido.
  const ctx: ExecutorContext = {
    workspaceId: wsId,
    plan,
    role,
    mode,
    canEdit,
    canOperate,
    locale,
    t,
    prefs,
    setPrefs,
    importedBibles,
    live: live.state,
    addItem,
    setCurrentService: setCurrent,
    openPage,
    showMe,
    onCard: (card) => patchLast((e) => ({ ...e, parts: [...e.parts, { kind: "card", card }] })),
    sources,
  };
  const ctxRef = useRef(ctx);
  useEffect(() => {
    ctxRef.current = ctx;
  });

  const contextText = async (): Promise<string> => {
    const c = ctxRef.current;
    const id = (await getDB().meta.get(`current-service:${c.workspaceId}`))?.value as string | undefined;
    const service = id ? await getDB().services.get(id) : undefined;
    const now = new Date();
    return `<contexto>
página: ${window.location.pathname}${window.location.search}
fecha y hora: ${now.toLocaleDateString("es", { weekday: "long" })} ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${now.toTimeString().slice(0, 5)}
idioma de la app: ${c.locale}
plan: ${c.plan} · rol: ${c.role}
servicio abierto: ${service && !service.deleted_at ? service.title || "sin título" : "ninguno"}
versión de la Biblia: ${c.prefs.bibleVersion} · líneas por diapositiva: ${c.prefs.linesPerSlide}
</contexto>`;
  };

  /** Una letra pegada llega al modelo numerada, para que la use como fuente sin copiarla. */
  const userMessage = async (text: string): Promise<ChatMessage> => {
    let body = text;
    if (sourceLines(text).length >= PASTE_LINES) {
      const id = `paste:${sources.size + 1}`;
      sources.set(id, { text });
      body = `Texto pegado por la persona (source_id: ${id}; las líneas numeradas pueden incluir su pedido, además de la letra):\n${numberedText(text)}`;
    }
    return { role: "user", content: [{ type: "text", text: await contextText() }, { type: "text", text: body }] };
  };

  const answerLocal = (text: string, own: ChatEntry[]) => {
    const topics = searchManual(text, 4);
    setEntries([...own, { id: uid(), role: "assistant", parts: topics.length ? [{ kind: "topics", topics }] : [{ kind: "text", text: t("ai.noTopic") }] }]);
  };

  const run = async (text: string, own: ChatEntry[]) => {
    retryText.current = text;
    if (local) return answerLocal(text, own);
    const controller = new AbortController();
    abort.current = controller;
    setEntries([...own, { id: uid(), role: "assistant", parts: [] }]);
    setBusy(true);
    setStatus("ai.st.thinking");
    let fresh = true;
    let progress: ChatMessage[] | null = null;
    try {
      const { messages, stop } = await runTurn(history.current, await userMessage(text), {
        workspaceId: wsId,
        signal: controller.signal,
        token: async () => (await getSupabase()?.auth.getSession())?.data.session?.access_token ?? null,
        onQuota: (used, limit) => setQuota({ used, limit }),
        onProgress: (m) => {
          progress = m;
        },
        onStep: () => {
          fresh = true;
        },
        onStatus: (name) => setStatus(STATUS_KEYS[name] ?? "ai.st.thinking"),
        onText: (delta) => {
          setStatus(null);
          const start = fresh;
          fresh = false;
          patchLast((e) => {
            const last = e.parts[e.parts.length - 1];
            if (last?.kind === "text" && !start) return { ...e, parts: [...e.parts.slice(0, -1), { kind: "text", text: last.text + delta }] };
            return { ...e, parts: [...e.parts, { kind: "text", text: delta }] };
          });
        },
        runTool: (name, input) => {
          setStatus(STATUS_KEYS[name] ?? "ai.st.thinking");
          return runTool(name, input, ctxRef.current);
        },
      });
      // Un rechazo no queda en la charla: si no, volvería a rechazarse todo lo que sigue.
      if (stop !== "refusal") history.current = messages;
      if (stop === "refusal") patchLast((e) => ({ ...e, notice: { key: "ai.refused" } }));
      else if (stop === "max_tokens" || stop === "max_steps") patchLast((e) => ({ ...e, notice: { key: "ai.cut" } }));
    } catch (e) {
      // Lo que ya se hizo queda en la charla; reintentar sigue desde ahí en vez de repetirlo.
      if (progress) {
        history.current = closeOpenTools(progress);
        retryText.current = CONTINUE;
      }
      if (controller.signal.aborted) return patchLast((x) => ({ ...x, notice: { key: "ai.stopped" } }));
      const err = e instanceof AssistantError ? e : new AssistantError("provider");
      if (!(e instanceof AssistantError)) console.error("[asistente]", e);
      if (err.used !== undefined && err.limit !== undefined) setQuota({ used: err.used, limit: err.limit });
      const reason = LOCAL_CODES[err.code];
      if (reason) {
        // Sin IA por ahora: esta misma pregunta se contesta con la guía.
        setBlocked(reason);
        return answerLocal(text, own);
      }
      patchLast((x) => ({ ...x, notice: { key: ERROR_KEYS[err.code] ?? "ai.err.provider", retry: err.code !== "too_long" && err.code !== "unauthorized" } }));
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
        setStatus(null);
      }
    }
  };

  return {
    entries,
    status,
    busy,
    quota,
    local,
    spotlight,
    clearSpotlight: () => setSpotlight(null),
    send: (text: string) => {
      const clean = text.trim();
      if (!clean || abort.current) return;
      void run(clean, [...entries, { id: uid(), role: "user", parts: [{ kind: "text", text: clean }] }]);
    },
    retry: () => {
      if (abort.current || !retryText.current) return;
      // Se conservan las tarjetas de lo que sí se hizo.
      const last = entries[entries.length - 1];
      const own = last?.role === "assistant" && last.parts.length === 0 ? entries.slice(0, -1) : entries.map((e) => (e === last ? { ...e, notice: undefined } : e));
      void run(retryText.current, own);
    },
    stop: () => abort.current?.abort(),
    reset: () => {
      abort.current?.abort();
      abort.current = null;
      setBusy(false);
      setStatus(null);
      history.current = [];
      sources.clear();
      setEntries([]);
    },
    undo: async (entryId: string, card: ActionCard) => {
      await card.undo?.();
      setEntries((list) => list.map((e) => (e.id === entryId ? { ...e, parts: e.parts.map((p) => (p.kind === "card" && p.card.id === card.id ? { ...p, undone: true } : p)) } : e)));
    },
    openPage,
    showMe,
  };
}
