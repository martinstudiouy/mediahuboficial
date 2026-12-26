import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantEvent } from "@/lib/assistant/protocol";

/** Prueba la ruta contra una API de mentira por HTTP: se ve el pedido real que arma el SDK. */
const db = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  quota: { ok: true, used: 3, limit: 100 } as Record<string, unknown>,
  calls: [] as Array<[string, unknown]>,
}));
vi.mock("@/lib/billing/mercadopago", () => ({
  admin: () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    rpc: async (name: string, args: unknown) => (db.calls.push([name, args]), { data: name === "consume_ai" ? db.quota : null, error: null }),
    from: (table: string) => ({ insert: async (row: unknown) => (db.calls.push([table, row]), { error: null }) }),
  }),
}));

const ws = "7b0b4f0e-7f0e-4b5a-9c53-0d7a3f1f2c11";
let server: Server;
let seen: { headers: Record<string, unknown>; body: Record<string, unknown> } | null = null;
let failWith = 0;

const EVENTS = [
  { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 90 } } },
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Ya la busco" } },
  { type: "content_block_stop", index: 0 },
  { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "t1", name: "search_lyrics", input: {} } },
  { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"query":"sublime"}' } },
  { type: "content_block_stop", index: 1 },
  { type: "message_delta", delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: 20 } },
  { type: "message_stop" },
];

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      seen = { headers: req.headers, body: JSON.parse(raw) };
      if (failWith) {
        res.writeHead(failWith, { "content-type": "application/json" });
        return res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "falla" } }));
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const e of EVENTS) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  vi.stubEnv("ANTHROPIC_BASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "clave-de-prueba");
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.close();
});
beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "clave-de-prueba");
  Object.assign(db, { user: { id: "u1" }, quota: { ok: true, used: 3, limit: 100 }, calls: [] });
  seen = null;
  failWith = 0;
});

async function post(headers: Record<string, string> = { authorization: "Bearer sesion" }) {
  const { POST } = await import("@/app/api/assistant/route");
  return POST(new Request("http://local/api/assistant", { method: "POST", headers, body: JSON.stringify({ workspaceId: ws, messages: [{ role: "user", content: [{ type: "text", text: "Buscá Sublime" }] }] }) }) as unknown as NextRequest);
}
const events = async (res: Response) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l) as AssistantEvent);

describe("/api/assistant", () => {
  it("transmite la respuesta y registra el uso", async () => {
    const out = await events(await post());
    expect(out).toEqual([
      { t: "quota", used: 3, limit: 100 },
      { t: "text", d: "Ya la busco" },
      { t: "status", name: "search_lyrics" },
      expect.objectContaining({ t: "final", stop: "tool_use", content: [expect.objectContaining({ type: "text" }), expect.objectContaining({ type: "tool_use", input: { query: "sublime" } })] }),
    ]);
    expect(db.calls).toEqual([
      ["consume_ai", { p_ws: ws, p_user: "u1", p_step: false }],
      ["ai_usage", expect.objectContaining({ feature: "assistant", tokens_in: 100, tokens_out: 20 })],
    ]);
  });

  it("fija modelo, instrucciones y herramientas en el servidor", async () => {
    await events(await post());
    const body = seen!.body as { model: string; system: Array<{ cache_control: unknown }>; tools: Array<{ name: string }>; thinking: unknown };
    expect(body.model).toBe("claude-sonnet-5-5");
    expect(body.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(body.tools.map((t) => t.name)).toEqual(expect.arrayContaining(["save_song", "add_scripture", "web_search"]));
    expect(body).not.toHaveProperty("tool_choice");
    expect(body).not.toHaveProperty("temperature");
  });

  it("corta antes de llamar a la IA si falta sesión, plan, cupo o configuración", async () => {
    expect((await post({})).status).toBe(401);
    db.user = null;
    expect((await post()).status).toBe(401);
    db.user = { id: "u1" };
    db.quota = { ok: false, reason: "plan" };
    expect((await post()).status).toBe(402);
    db.quota = { ok: false, reason: "quota", used: 100, limit: 100 };
    const res = await post();
    expect([res.status, await res.json()]).toEqual([429, { error: "quota", used: 100, limit: 100 }]);
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await post()).status).toBe(503);
    expect(seen).toBeNull();
  });

  it("devuelve la consulta si la IA falla sin contestar", async () => {
    failWith = 400;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await events(await post())).at(-1)).toEqual({ t: "error", code: "provider" });
    expect(db.calls.map((c) => c[0])).toEqual(["consume_ai", "refund_ai"]);
    log.mockRestore();
  });
});
