/** Lo que viaja entre el panel y /api/assistant: una línea JSON por evento. */
import { z } from "zod";

export interface ContentBlock {
  type: string;
  [k: string]: unknown;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: ContentBlock[];
}

export type AssistantErrorCode = "not_configured" | "unauthorized" | "forbidden" | "plan" | "quota" | "rate" | "too_long" | "bad_request" | "busy" | "provider" | "offline";

export type AssistantEvent =
  | { t: "quota"; used: number; limit: number }
  | { t: "text"; d: string }
  /** El modelo empezó a pensar, a buscar en la web o a preparar una herramienta. */
  | { t: "status"; name: string }
  | { t: "ping" }
  | { t: "final"; content: ContentBlock[]; stop: string | null }
  | { t: "error"; code: AssistantErrorCode };

export const MAX_BODY = 600_000;
export const MAX_INPUT = 14_000;
const MAX_MESSAGES = 240;

/** Solo pasan los bloques que arma el panel o que devolvió la API: nada de imágenes ni archivos. */
const ALLOWED = {
  user: new Set(["text", "tool_result"]),
  assistant: new Set(["text", "thinking", "redacted_thinking", "tool_use", "server_tool_use", "web_search_tool_result", "fallback"]),
};

const bodySchema = z.object({
  workspaceId: z.uuid(),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.array(z.looseObject({ type: z.string() })).min(1).max(80) }))
    .min(1)
    .max(MAX_MESSAGES),
});

export type ParsedRequest = { ok: true; workspaceId: string; messages: ChatMessage[]; step: boolean } | { ok: false; code: "bad_request" | "too_long" };

export function parseAssistantRequest(raw: string): ParsedRequest {
  if (raw.length > MAX_BODY) return { ok: false, code: "too_long" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, code: "bad_request" };
  }
  const p = bodySchema.safeParse(json);
  if (!p.success) return { ok: false, code: "bad_request" };
  const messages = p.data.messages as ChatMessage[];
  if (messages[0].role !== "user" || !messages.every((m) => m.content.every((b) => ALLOWED[m.role].has(b.type)))) return { ok: false, code: "bad_request" };
  // Los resultados de herramientas son texto que arma el panel.
  if (!messages.every((m) => m.content.every((b) => b.type !== "tool_result" || typeof b.content === "string"))) return { ok: false, code: "bad_request" };
  const last = messages[messages.length - 1];
  const step = last.role === "assistant" || last.content.every((b) => b.type === "tool_result");
  if (!step && last.content.reduce((n, b) => n + (typeof b.text === "string" ? b.text.length : 0), 0) > MAX_INPUT * 2) return { ok: false, code: "too_long" };
  return { ok: true, workspaceId: p.data.workspaceId, messages, step };
}
