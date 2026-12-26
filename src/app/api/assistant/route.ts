import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { systemPrompt } from "@/lib/assistant/prompt";
import { parseAssistantRequest, type AssistantErrorCode, type AssistantEvent, type ContentBlock } from "@/lib/assistant/protocol";
import { toolDefinitions } from "@/lib/assistant/tools";
import { admin } from "@/lib/billing/mercadopago";

/**
 * Asistente con IA. La clave nunca sale del servidor. Acá se controla la sesión, el espacio, el
 * plan y el cupo, y se fijan las instrucciones y las herramientas: el navegador solo manda la
 * conversación. Las herramientas las ejecuta el panel, porque los datos viven en el equipo.
 */
export const maxDuration = 60;

const MODEL = process.env.ASSISTANT_MODEL || "claude-sonnet-5-5";
const MAX_TOKENS = 8000;

// Instrucciones y herramientas iguales byte a byte en todos los pedidos: así sirve la caché.
const SYSTEM = systemPrompt();
const TOOLS = toolDefinitions();

const STATUS: Record<AssistantErrorCode, number> = {
  not_configured: 503,
  unauthorized: 401,
  forbidden: 403,
  plan: 402,
  quota: 429,
  rate: 429,
  too_long: 413,
  bad_request: 400,
  busy: 503,
  provider: 502,
  offline: 503,
};

const fail = (code: AssistantErrorCode, extra: Record<string, unknown> = {}) => Response.json({ error: code, ...extra }, { status: STATUS[code] });

function errorCode(e: unknown): AssistantErrorCode {
  if (e instanceof Anthropic.RateLimitError) return "busy";
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "not_configured";
  if (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503)) return "busy";
  return "provider";
}

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return fail("not_configured");
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail("unauthorized");

  const parsed = parseAssistantRequest(await request.text());
  if (!parsed.ok) return fail(parsed.code);
  const { workspaceId, messages, step } = parsed;

  const db = admin();
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return fail("unauthorized");
  const userId = auth.user.id;
  const { data: quota, error } = await db.rpc("consume_ai", { p_ws: workspaceId, p_user: userId, p_step: step });
  if (error) {
    console.error("[assistant quota]", error.message);
    return fail("provider");
  }
  const q = quota as { ok: boolean; reason?: "forbidden" | "plan" | "quota"; used?: number; limit?: number };
  if (!q.ok) return fail(q.reason ?? "forbidden", { used: q.used, limit: q.limit });

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 55_000 });
  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: ["server-side-fallback-2026-07-01", "thinking-binding-controls-2026-08-01"],
      // Si el filtro de seguridad rechaza un pedido común, contesta otro modelo en lugar de fallar.
      fallbacks: "default",
      thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      // Las entradas de las herramientas no se muestran mientras se escriben: se deja que la API
      // las valide enteras (sin eager_input_streaming).
      tools: [
        ...TOOLS,
        ...(process.env.ASSISTANT_WEB_SEARCH === "off" ? [] : [{ type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 2, allowed_callers: ["direct" as const] }]),
      ],
      messages: messages as Anthropic.Beta.BetaMessageParam[],
    },
    { signal: request.signal },
  );

  const encoder = new TextEncoder();
  let beat: ReturnType<typeof setInterval> | undefined;
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: AssistantEvent) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      };
      // Mantiene viva la conexión mientras el modelo piensa.
      beat = setInterval(() => send({ t: "ping" }), 5000);
      let answered = false;
      if (q.used !== undefined && q.limit !== undefined) send({ t: "quota", used: q.used, limit: q.limit });
      try {
        stream.on("streamEvent", (event) => {
          if (event.type === "content_block_start") {
            answered = true;
            const b = event.content_block;
            if (b.type === "tool_use" || b.type === "server_tool_use") send({ t: "status", name: b.name });
            else if (b.type === "thinking") send({ t: "status", name: "thinking" });
          } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") send({ t: "text", d: event.delta.text });
        });
        const message = await stream.finalMessage();
        send({ t: "final", content: message.content as unknown as ContentBlock[], stop: message.stop_reason });
        const u = message.usage;
        const { error: logError } = await db.from("ai_usage").insert({
          workspace_id: workspaceId,
          user_id: userId,
          feature: "assistant",
          tokens_in: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
          tokens_out: u.output_tokens,
        });
        if (logError) console.error("[assistant usage]", logError.message);
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("[assistant]", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
          if (!answered && !step) await db.rpc("refund_ai", { p_ws: workspaceId });
          send({ t: "error", code: errorCode(e) });
        }
      } finally {
        clearInterval(beat);
        open = false;
        try {
          controller.close();
        } catch {
          // La persona cerró la conexión antes de tiempo.
        }
      }
    },
    cancel() {
      open = false;
      clearInterval(beat);
      stream.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}
