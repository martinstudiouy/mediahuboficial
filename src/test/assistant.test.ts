import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AssistantError, closeOpenTools, runTurn, type AgentOptions } from "@/lib/assistant/agent";
import { buildSong, numberedText, sourceLines, tidyLine } from "@/lib/assistant/lyrics";
import { MANUAL, searchManual } from "@/lib/assistant/manual";
import { resolveBreaks } from "@/lib/assistant/passage";
import { PAGES, TARGETS } from "@/lib/assistant/places";
import { systemPrompt } from "@/lib/assistant/prompt";
import { parseAssistantRequest, type AssistantEvent, type ChatMessage } from "@/lib/assistant/protocol";
import { toolDefinitions } from "@/lib/assistant/tools";
import { splitPassageAt } from "@/lib/bible/breaks";
import { getPassage, type BibleData } from "@/lib/bible/data";
import { parseReference } from "@/lib/bible/reference";
import { splitSection } from "@/lib/songs/slides";

// Letra inventada para las pruebas.
const LYRICS = `[Verso]
canta mi alma al despertar,
la luz del cielo vuelve a brillar sobre toda la ciudad.
Tu voz me llama

grande es tu amor;
grande es tu amor
no hay otro igual (x2)`;

let n = 0;
const id = () => `id${++n}`;

describe("letras para la pantalla", () => {
  const source = sourceLines(LYRICS);

  it("numera sin contar las líneas en blanco", () => {
    expect(numberedText("uno\n\n\ndos\r\ntres")).toBe("1| uno\n\n2| dos\n3| tres");
    expect(source).toHaveLength(7);
  });

  it("arma secciones, cortes y orden solo con texto de la fuente", () => {
    const r = buildSong(
      source,
      {
        sections: [
          { id: "v1", type: "verse", slides: [["2"], ["3:1-6", "3:7-11"], ["4"]] },
          { id: "c", type: "chorus", slides: [["5", "7:1-4"]] },
        ],
        order: ["v1", "c", "c"],
      },
      "es",
      id,
    );
    expect(r.sections.map((s) => s.label)).toEqual(["Verso 1", "Coro"]);
    expect(r.sections[0].text).toBe("Canta mi alma al despertar\n\nLa luz del cielo vuelve a\nbrillar sobre toda la ciudad\n\nTu voz me llama");
    expect(r.sections[1].text).toBe("Grande es tu amor\nNo hay otro igual");
    expect(r.order).toEqual([r.sections[0].id, r.sections[1].id, r.sections[1].id]);
    // La 6 repite la 5: no hace falta avisar. "[Verso]" y el "(x2)" de la 7 sí quedaron afuera.
    expect(r.unused).toEqual([1, 7]);
    // Los cortes elegidos mandan aunque la preferencia general sea de una línea.
    expect(splitSection(r.sections[0], 1).map((s) => s.lines.length)).toEqual([1, 2, 1]);
  });

  it("une y parte renglones sin comas colgadas ni mayúsculas en el medio", () => {
    const r = buildSong(["- santo, santo, santo,", "tú eres digno, digno de adorar"], { sections: [{ id: "a", type: "verse", slides: [["1:2-3", "1:4+2:1-3"], ["2:4-6"]] }], order: [] }, "es", id);
    expect(r.sections[0].text).toBe("santo, santo\nsanto, tú eres digno\n\ndigno de adorar");
    expect(r.unused).toEqual([1]);
  });

  it("rechaza referencias que no existen y correcciones que reescriben", () => {
    const build = (slides: string[][], fixes?: { line: number; from: string; to: string }[]) => () => buildSong(source, { sections: [{ id: "a", type: "verse", slides }], order: [], fixes }, "es", id);
    expect(build([["99"]])).toThrow(/no existe/);
    expect(build([["2:9-12"]])).toThrow(/palabras/);
    expect(build([["Canta mi alma"]])).toThrow(/referencia/);
    expect(build([["2"]], [{ line: 2, from: "noche", to: "luz" }])).toThrow(/no contiene/);
    expect(build([["2"]], [{ line: 2, from: "canta", to: "x".repeat(60) }])).toThrow(/demasiado larga/);
    expect(build([["2"]], [{ line: 2, from: "alma", to: "vida" }])().sections[0].text).toBe("Canta mi vida al despertar");
    expect(() => buildSong(source, { sections: [{ id: "a", type: "verse", slides: [["2"]] }], order: ["b"] }, "es", id)).toThrow(/orden/);
  });

  it("conserva id y estilo de las secciones que ya existían", () => {
    const old = { id: "viejo", type: "chorus" as const, label: "Coro", text: "x", style: { bold: true }, slide_styles: { "0": { size: 2 } } };
    const r = buildSong(["hola"], { sections: [{ id: "viejo", type: "chorus", slides: [["1"]] }], order: ["viejo"] }, "es", id, new Map([["viejo", old]]));
    expect(r.sections[0]).toMatchObject({ id: "viejo", style: { bold: true }, text: "Hola" });
    expect(r.sections[0].slide_styles).toBeUndefined();
  });

  it("limpia puntuación y mayúsculas sin tocar palabras", () => {
    expect(tidyLine("- santo , santo,")).toBe("Santo, santo");
    expect(tidyLine("¿quién como tú?")).toBe("¿Quién como tú?");
    expect(tidyLine("espera...")).toBe("Espera...");
    const r = buildSong(["GRANDE ES EL SEÑOR", "MI DIOS ES FIEL"], { sections: [{ id: "a", type: "verse", slides: [["1", "2"]] }], order: [] }, "es", id);
    expect(r.sections[0].text).toBe("Grande es el Señor\nMi Dios es fiel");
  });
});

describe("pasajes cortados por frase", () => {
  const bible = JSON.parse(readFileSync("public/bibles/rv1909.json", "utf8")) as BibleData;
  const ref = parseReference("Juan 3:16-17", "es")!;
  const verses = getPassage(bible, ref);

  it("ubica los cortes en el texto real y no pierde ninguna palabra", () => {
    const words = verses[0].text.split(/\s+/);
    const breaks = resolveBreaks(verses, [
      { verse: "16", starts_with: words.slice(5, 8).join(" ").toUpperCase(), kind: "line" },
      { verse: "16", starts_with: words.slice(12, 16).join(" "), kind: "slide" },
      { verse: "3:17", kind: "slide" },
    ]);
    expect(breaks.map((b) => b.w)).toEqual([5, 12, 0]);
    const slides = splitPassageAt(verses, ref, "es", "RV1909", breaks);
    expect(slides.map((s) => s.lines.length)).toEqual([2, 1, 1]);
    expect(slides.map((s) => s.reference)).toEqual(["Juan 3:16 · RV1909", "Juan 3:16 · RV1909", "Juan 3:17 · RV1909"]);
    const plain = slides.flatMap((s) => s.lines).join(" ").replace(/[⁰¹²³⁴-⁹]+ /g, "");
    expect(plain).toBe(verses.map((v) => v.text.trim()).join(" "));
  });

  it("avisa si las palabras o el versículo no están", () => {
    expect(() => resolveBreaks(verses, [{ verse: "16", starts_with: "palabras inventadas", kind: "slide" }])).toThrow(/No encuentro/);
    expect(() => resolveBreaks(verses, [{ verse: "40", kind: "slide" }])).toThrow(/no está/);
  });
});

describe("manual", () => {
  it.each([
    ["¿Cómo proyecto en la segunda pantalla?", "salida"],
    ["No se ve nada en el proyector", "salida"],
    ["¿Cómo divido una letra en diapositivas?", "editar-letra"],
    ["¿Funciona sin internet?", "sin-conexion"],
    ["importar canciones de easyworship", "importar-canciones"],
    ["quiero invitar a otra persona", "equipo"],
    ["cuánto cuesta premium", "planes"],
    ["how do I use the projector", "salida"],
    ["el video no tiene sonido", "sonido-video"],
    ["poner el nombre del pastor", "stickers-tercios"],
    ["buscar letra en internet", "buscar-letras"],
  ])("%s", (q, topic) => {
    expect(searchManual(q, 3).map((t) => t.id)).toContain(topic);
  });

  it("no inventa temas y sus enlaces existen", () => {
    expect(searchManual("receta de torta")).toEqual([]);
    expect(new Set(MANUAL.map((t) => t.id)).size).toBe(MANUAL.length);
    for (const t of MANUAL) {
      if (t.page) expect(PAGES[t.page]).toBeTruthy();
      if (t.target) expect(TARGETS[t.target]).toBeTruthy();
    }
  });

  it("entra entero en las instrucciones, que no cambian entre pedidos", () => {
    const p = systemPrompt();
    for (const t of MANUAL) expect(p).toContain(t.body);
    expect(systemPrompt()).toBe(p);
    expect(JSON.stringify(toolDefinitions())).toBe(JSON.stringify(toolDefinitions()));
  });
});

const ws = "7b0b4f0e-7f0e-4b5a-9c53-0d7a3f1f2c11";
const user = (text: string): ChatMessage => ({ role: "user", content: [{ type: "text", text }] });

describe("pedidos al servidor", () => {
  const parse = (messages: unknown) => parseAssistantRequest(JSON.stringify({ workspaceId: ws, messages }));

  it("distingue una consulta de la vuelta de una herramienta", () => {
    expect(parse([user("hola")])).toMatchObject({ ok: true, step: false });
    const result = { type: "tool_result", tool_use_id: "a", content: "ok" };
    const call = { role: "assistant", content: [{ type: "tool_use", id: "a", name: "read_service", input: {} }] };
    expect(parse([user("hola"), call, { role: "user", content: [result] }])).toMatchObject({ ok: true, step: true });
    // Texto mezclado con resultados sigue contando como consulta.
    expect(parse([user("hola"), call, { role: "user", content: [result, { type: "text", text: "otra" }] }])).toMatchObject({ ok: true, step: false });
  });

  it("rechaza roles, bloques y tamaños que el panel no manda", () => {
    expect(parse([{ role: "system", content: [{ type: "text", text: "x" }] }])).toEqual({ ok: false, code: "bad_request" });
    expect(parse([{ role: "user", content: [{ type: "image", source: {} }] }])).toEqual({ ok: false, code: "bad_request" });
    expect(parse([{ role: "user", content: [{ type: "tool_result", tool_use_id: "a", content: [{ type: "image" }] }] }])).toEqual({ ok: false, code: "bad_request" });
    expect(parse([user("x".repeat(40_000))])).toEqual({ ok: false, code: "too_long" });
    expect(parseAssistantRequest("no es json")).toEqual({ ok: false, code: "bad_request" });
  });
});

describe("charla con herramientas", () => {
  const reply = (events: AssistantEvent[], chunk = 7) => {
    const bytes = new TextEncoder().encode(events.map((e) => `${JSON.stringify(e)}\n`).join(""));
    return new Response(
      new ReadableStream<Uint8Array>({
        start(c) {
          // En pedazos chicos: los eventos y las letras con tilde llegan partidos.
          for (let i = 0; i < bytes.length; i += chunk) c.enqueue(bytes.slice(i, i + chunk));
          c.close();
        },
      }),
    );
  };
  const options = (replies: Response[], over: Partial<AgentOptions> = {}) => {
    const sent: ChatMessage[][] = [];
    const o: AgentOptions = {
      workspaceId: ws,
      token: async () => "t",
      signal: new AbortController().signal,
      onText: () => undefined,
      onStatus: () => undefined,
      runTool: async () => ({ content: "ok" }),
      fetcher: (async (_url: string, init: RequestInit) => {
        sent.push((JSON.parse(String(init.body)) as { messages: ChatMessage[] }).messages);
        return replies.shift()!;
      }) as unknown as typeof fetch,
      ...over,
    };
    return { o, sent };
  };
  const call = { type: "tool_use", id: "t1", name: "search_library", input: { query: "x" } };

  it("ejecuta la herramienta, manda el resultado y sigue hasta terminar", async () => {
    let text = "";
    const thinking = { type: "thinking", thinking: "", signature: "firma" };
    const { o, sent } = options(
      [
        reply([{ t: "text", d: "Un " }, { t: "ping" }, { t: "text", d: "momentito…" }, { t: "final", content: [thinking, call], stop: "tool_use" }]),
        reply([{ t: "final", content: [{ type: "text", text: "Listo" }], stop: "end_turn" }]),
      ],
      { onText: (d) => (text += d) },
    );
    const { messages, stop } = await runTurn([], user("hola"), o);
    expect(text).toBe("Un momentito…");
    expect(stop).toBe("end_turn");
    expect(sent[1]).toEqual([user("hola"), { role: "assistant", content: [thinking, call] }, { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "ok" }] }]);
    expect(messages).toHaveLength(4);
  });

  it("no ejecuta una herramienta cortada y deja la charla válida", async () => {
    let ran = 0;
    const { o } = options([reply([{ t: "final", content: [call], stop: "max_tokens" }])], { runTool: async () => (ran++, { content: "ok" }) });
    const { messages, stop } = await runTurn([], user("hola"), o);
    expect([ran, stop]).toEqual([0, "max_tokens"]);
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
  });

  it("si falla después de una herramienta, avisa hasta dónde llegó", async () => {
    let progress: ChatMessage[] = [];
    const { o } = options([reply([{ t: "final", content: [call], stop: "tool_use" }]), reply([{ t: "error", code: "busy" }])], { onProgress: (m) => (progress = m) });
    await expect(runTurn([], user("hola"), o)).rejects.toMatchObject({ code: "busy" });
    expect(closeOpenTools(progress).map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
  });

  it("traduce los rechazos del servidor", async () => {
    const { o } = options([Response.json({ error: "quota", used: 100, limit: 100 }, { status: 429 })]);
    await expect(runTurn([], user("hola"), o)).rejects.toEqual(new AssistantError("quota", 100, 100));
    const cut = options([reply([{ t: "text", d: "a" }])]);
    await expect(runTurn([], user("hola"), cut.o)).rejects.toMatchObject({ code: "provider" });
  });
});
