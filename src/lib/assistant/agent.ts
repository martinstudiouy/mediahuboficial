/**
 * Conversación con el asistente desde el navegador: manda la charla, muestra el texto a medida que
 * llega, ejecuta las herramientas que pide el modelo y vuelve a mandar hasta que termina.
 */
import type { AssistantErrorCode, AssistantEvent, ChatMessage, ContentBlock } from "./protocol";

export class AssistantError extends Error {
  constructor(
    readonly code: AssistantErrorCode,
    readonly used?: number,
    readonly limit?: number,
  ) {
    super(code);
  }
}

export interface ToolOutcome {
  content: string;
  isError?: boolean;
}

export interface AgentHooks {
  onText: (delta: string) => void;
  onStatus: (name: string) => void;
  onQuota?: (used: number, limit: number) => void;
  /** Empieza una vuelta nueva después de usar herramientas: el texto que sigue es otro párrafo. */
  onStep?: () => void;
  runTool: (name: string, input: unknown) => Promise<ToolOutcome>;
  /** La charla después de ejecutar herramientas: si después algo falla, se sigue desde acá sin repetirlas. */
  onProgress?: (messages: ChatMessage[]) => void;
}

export interface AgentOptions extends AgentHooks {
  workspaceId: string;
  token: () => Promise<string | null>;
  signal: AbortSignal;
  fetcher?: typeof fetch;
}

/** Tope de vueltas por pedido: corta un modelo que se queda llamando herramientas. */
export const MAX_STEPS = 16;

/** Lee el cuerpo línea por línea; cada línea es un evento. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AssistantEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += value ?? "";
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) if (line.trim()) yield JSON.parse(line) as AssistantEvent;
      if (done) break;
    }
    if (buffer.trim()) yield JSON.parse(buffer) as AssistantEvent;
  } finally {
    reader.cancel().catch(() => undefined);
  }
}

async function request(messages: ChatMessage[], o: AgentOptions): Promise<{ content: ContentBlock[]; stop: string | null }> {
  const token = await o.token();
  let res: Response;
  try {
    res = await (o.fetcher ?? fetch)("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ workspaceId: o.workspaceId, messages }),
      signal: o.signal,
    });
  } catch (e) {
    if (o.signal.aborted) throw e;
    throw new AssistantError("offline");
  }
  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => ({}))) as { error?: AssistantErrorCode; used?: number; limit?: number };
    throw new AssistantError(err.error ?? "provider", err.used, err.limit);
  }
  try {
    for await (const e of readEvents(res.body)) {
      if (e.t === "text") o.onText(e.d);
      else if (e.t === "status") o.onStatus(e.name);
      else if (e.t === "quota") o.onQuota?.(e.used, e.limit);
      else if (e.t === "error") throw new AssistantError(e.code);
      else if (e.t === "final") return { content: e.content, stop: e.stop };
    }
  } catch (e) {
    if (e instanceof AssistantError || o.signal.aborted) throw e;
    throw new AssistantError("provider");
  }
  // Se cortó antes del final (tiempo máximo del servidor o conexión).
  throw new AssistantError("provider");
}

/**
 * Atiende un pedido completo. Devuelve la conversación con lo que se agregó; la original no se
 * toca, así ante un error se puede reintentar desde el mismo punto. La charla solo crece: el
 * modelo valida que lo anterior no haya cambiado.
 */
export async function runTurn(history: ChatMessage[], user: ChatMessage, o: AgentOptions): Promise<{ messages: ChatMessage[]; stop: string | null }> {
  let messages = [...history, user];
  for (let step = 0; step < MAX_STEPS; step++) {
    if (step > 0) o.onStep?.();
    const { content, stop } = await request(messages, o);
    if (content.length) messages = [...messages, { role: "assistant", content }];
    // La API cortó una búsqueda larga: se sigue donde quedó.
    if (stop === "pause_turn" && content.length) continue;
    // Con cualquier otro corte la entrada de la herramienta puede estar incompleta: no se ejecuta.
    if (stop !== "tool_use") return { messages: closeOpenTools(messages), stop };
    const results: ContentBlock[] = [];
    for (const block of content) {
      if (block.type !== "tool_use") continue;
      o.signal.throwIfAborted();
      const out = await o.runTool(String(block.name), block.input);
      results.push({ type: "tool_result", tool_use_id: block.id, content: out.content, ...(out.isError ? { is_error: true } : {}) });
    }
    messages = [...messages, { role: "user", content: results }];
    o.onProgress?.(messages);
  }
  return { messages: closeOpenTools(messages), stop: "max_steps" };
}

/** Deja la charla lista para otro mensaje: toda herramienta pedida necesita su resultado. */
export function closeOpenTools(messages: ChatMessage[]): ChatMessage[] {
  const last = messages[messages.length - 1];
  if (last.role === "user") return [...messages, { role: "assistant", content: [{ type: "text", text: "…" }] }];
  const open = last.content.filter((b) => b.type === "tool_use");
  if (open.length === 0) return messages;
  return [
    ...messages,
    { role: "user", content: open.map((b) => ({ type: "tool_result", tool_use_id: b.id, is_error: true, content: "No se ejecutó: la respuesta quedó cortada." })) },
    { role: "assistant", content: [{ type: "text", text: "…" }] },
  ];
}
