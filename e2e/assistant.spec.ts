import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Letra inventada para la prueba.
const LYRICS = "Cuando amanece tu luz me alcanza\ny en el silencio vuelvo a cantar\n\nEres mi casa, eres mi canto, nunca me sueltas al caminar\nNunca me sueltas al caminar\n\nVuelvo a tu mesa con las manos abiertas\ntodo lo nuevo nace de ti";

type Block = { type: string; [k: string]: unknown };
type Msg = { role: string; content: Block[] };
type Reply = { text?: string; tools?: Array<[string, unknown]> };

/** Un modelo de mentira: cada pedido recibe la próxima respuesta del guion. */
async function mockAssistant(page: Page, script: Array<(last: string) => Reply>) {
  let used = 0;
  let n = 0;
  await page.route("**/api/assistant", async (route) => {
    const { messages } = route.request().postDataJSON() as { messages: Msg[] };
    const last = messages.at(-1)!.content;
    if (last.every((b) => b.type !== "tool_result")) used++;
    const { text = "", tools = [] } = script.shift()!(last.map((b) => String(b.content ?? b.text ?? "")).join("\n"));
    const content: Block[] = [...(text ? [{ type: "text", text }] : []), ...tools.map(([name, input]) => ({ type: "tool_use", id: `t${++n}`, name, input }))];
    const events = [{ t: "quota", used, limit: 100 }, ...(text ? [{ t: "text", d: text }] : []), { t: "final", content, stop: tools.length ? "tool_use" : "end_turn" }];
    await route.fulfill({ contentType: "application/x-ndjson", body: events.map((e) => `${JSON.stringify(e)}\n`).join("") });
  });
}

async function enter(page: Page, context: BrowserContext, ai: boolean) {
  await context.addInitScript((force) => {
    localStorage.setItem("mediahub-tour-done", "1");
    localStorage.setItem("mediahub-demo", "1");
    if (force) localStorage.setItem("mediahub-assistant-force", "1");
  }, ai);
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText("Santo, Santo, Santo").first()).toBeVisible();
  await page.getByTestId("open-assistant").click();
  return page.getByTestId("assistant-panel");
}

test("asistente: busca una letra, la divide, la agrega al servicio y se puede deshacer", async ({ page, context }) => {
  await page.route("**/api/lyrics/search?**", (route) =>
    route.fulfill({ json: { results: [{ id: "lrclib:9", title: "Vuelvo a tu mesa", artist: "Banda Libre", album: "", lyrics: LYRICS }] } }),
  );
  await mockAssistant(page, [
    () => ({ text: "La busco.", tools: [["search_lyrics", { query: "vuelvo a tu mesa" }]] }),
    (last) => {
      expect(last).toContain("3| Eres mi casa, eres mi canto, nunca me sueltas al caminar");
      return {
        tools: [
          [
            "save_song",
            {
              source_id: "lrclib:9",
              title: "Vuelvo a tu mesa",
              sections: [
                { id: "v1", type: "verse", slides: [["1", "2"]] },
                { id: "c", type: "chorus", slides: [["3:1-3", "3:4-6"], ["3:7-11"]] },
                { id: "p", type: "bridge", slides: [["5", "6"]] },
              ],
              order: ["v1", "c", "p", "c"],
            },
          ],
        ],
      };
    },
    (last) => ({ tools: [["add_song_to_service", { song_id: (JSON.parse(last) as { song_id: string }).song_id }]] }),
    () => ({ text: "Listo: quedó con **verso, coro y puente**, y el coro se repite al final." }),
  ]);
  const panel = await enter(page, context, true);
  await panel.getByRole("textbox").fill("Buscá Vuelvo a tu mesa y sumala al servicio");
  await page.keyboard.press("Enter");

  await expect(panel.getByText("verso, coro y puente")).toBeVisible();
  const cards = panel.getByTestId("assistant-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Vuelvo a tu mesa está en la biblioteca");
  await expect(cards.first()).toContainText("3 secciones · 4 diapositivas");
  await expect(cards.first().getByRole("listitem").nth(1)).toHaveText("Eres mi casaeres mi canto");
  await expect(panel.getByText("1/100")).toBeVisible();
  await expect(page.locator("main").getByText("Vuelvo a tu mesa").first()).toBeVisible();

  // Escribir en el chat no maneja la cabina.
  const live = await page.evaluate(() => localStorage.getItem("mediahub-live-state"));
  await panel.getByRole("textbox").fill("");
  await page.keyboard.type("b n ");
  await panel.getByRole("button", { name: "Conversación nueva" }).focus();
  await page.keyboard.press("b");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => localStorage.getItem("mediahub-live-state"))).toBe(live);

  // "Ver" abre la canción con el chat al lado; deshacer la saca de la biblioteca.
  await cards.first().getByRole("button", { name: "Ver", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/letras/);
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue("Vuelvo a tu mesa");
  await expect(panel).toBeVisible();
  await cards.nth(1).getByRole("button", { name: "Deshacer" }).click();
  await expect(cards.nth(1)).toContainText("Deshecho");
  await cards.first().getByRole("button", { name: "Deshacer" }).click();
  await expect(cards.first()).toContainText("Deshecho");
  await expect(page.locator("main").getByText("Vuelvo a tu mesa").filter({ visible: true })).toHaveCount(0);
});

test("asistente: agrega un pasaje cortado por frases y corrige un corte mal pedido", async ({ page, context }) => {
  await mockAssistant(page, [
    () => ({ tools: [["bible_lookup", { reference: "Salmos 23:1-2" }]] }),
    (last) => {
      expect(last).toContain("JEHOVÁ es mi pastor");
      return { tools: [["add_scripture", { reference: "Salmos 23:1-2", breaks: [{ verse: "1", starts_with: "no está escrito", kind: "slide" }] }]] };
    },
    (last) => {
      expect(last).toContain("No encuentro");
      return { tools: [["add_scripture", { reference: "Salmos 23:1-2", breaks: [{ verse: "1", starts_with: "nada me faltará", kind: "line" }, { verse: "2", kind: "slide" }, { verse: "2", starts_with: "Junto a aguas", kind: "slide" }] }]] };
    },
    () => ({ text: "Quedó en tres diapositivas." }),
  ]);
  const panel = await enter(page, context, true);
  await panel.getByRole("textbox").fill("Agregá el Salmo 23:1-2");
  await panel.getByRole("button", { name: "Enviar" }).click();
  await expect(panel.getByText("Quedó en tres diapositivas.")).toBeVisible();
  await expect(panel.getByTestId("assistant-card")).toHaveCount(1);
  await expect(panel.getByTestId("assistant-card").getByRole("listitem")).toHaveCount(3);
  // La cabina muestra los mismos cortes.
  await page.locator("main").getByRole("button", { name: "Salmos 23:1-2" }).first().click();
  await expect(page.locator("main").getByText(/junto á aguas/).first()).toBeVisible();
});

test("asistente: sin IA responde con la guía y señala el botón", async ({ page, context }) => {
  const panel = await enter(page, context, false);
  await expect(panel.getByText("La IA necesita una cuenta en la nube")).toBeVisible();
  await panel.getByRole("button", { name: "¿Cómo proyecto en la segunda pantalla?" }).click();
  await expect(panel.getByTestId("assistant-topic")).toBeVisible();
  await panel.getByRole("button", { name: "Mostrame dónde" }).click();
  await expect(page.getByTestId("assistant-spotlight")).toBeVisible();
  await panel.getByRole("textbox").focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  // Al volver a abrir, la conversación sigue ahí.
  await page.getByTestId("open-assistant").click();
  await expect(panel.getByTestId("assistant-topic")).toBeVisible();
});

test("asistente: si el servicio de IA falla, avisa y se puede reintentar", async ({ page, context }) => {
  let fail = true;
  const panel = await enter(page, context, true);
  await page.route("**/api/assistant", (route) =>
    fail
      ? route.fulfill({ contentType: "application/x-ndjson", body: '{"t":"error","code":"busy"}\n' })
      : route.fulfill({ contentType: "application/x-ndjson", body: '{"t":"text","d":"Hola"}\n{"t":"final","content":[{"type":"text","text":"Hola"}],"stop":"end_turn"}\n' }),
  );
  await panel.getByRole("textbox").fill("hola");
  await page.keyboard.press("Enter");
  await expect(panel.getByText("La IA está muy pedida")).toBeVisible();
  fail = false;
  await panel.getByRole("button", { name: "Reintentar" }).click();
  await expect(panel.getByTestId("assistant-reply").last()).toHaveText("Hola");
});
