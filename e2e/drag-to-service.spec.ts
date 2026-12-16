import { expect, test, type Locator, type Page } from "@playwright/test";

/** Arrastra con el mouse en varios pasos y deja el puntero sobre `to` (fracción vertical `fy`) antes de soltar. */
async function dragTo(page: Page, from: Locator, to: Locator, fy = 0.25, beforeDrop?: () => Promise<void>) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * fy, { steps: 18 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * fy + 1, { steps: 2 });
  if (beforeDrop) await beforeDrop();
  await page.mouse.up();
}

const labels = (page: Page) =>
  page.locator('[data-tour="service"] li').evaluateAll((els) =>
    els.map((el) => (el.hasAttribute("data-section") ? `H:${(el.querySelector("input") as HTMLInputElement | null)?.value ?? ""}` : (el as HTMLElement).innerText)),
  );
const indexOf = (list: string[], re: RegExp) => list.findIndex((x) => re.test(x));

test("arrastrar al servicio: línea de destino, sección resaltada, Deshacer y menú Agregar en…", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();
  await page.getByRole("tab", { name: "Letras" }).click();

  const song = page.locator("[data-song-row]").first();
  const juan = page.locator('[data-tour="service"] li', { hasText: "Juan 3:16-17" });
  const before = await labels(page);

  // Mientras se arrastra: tarjeta fantasma, línea violeta y la sección "Palabra" resaltada.
  await dragTo(page, song, juan, 0.2, async () => {
    await expect(page.locator(".drag-ghost")).toBeVisible();
    await expect(page.locator('[data-tour="service"] .drop-line')).toHaveCount(1);
    await expect(page.locator('[data-tour="service"] [data-drop-into="true"] input')).toHaveValue(/palabra/i);
  });
  // Queda justo antes de "Juan 3:16-17".
  await expect.poll(async () => (await labels(page)).length).toBe(before.length + 1);
  const after = await labels(page);
  expect(indexOf(after, /Juan 3:16-17/)).toBe(indexOf(before, /Juan 3:16-17/) + 1);
  expect(after[indexOf(after, /Juan 3:16-17/) - 1]).toMatch(/Santo, Santo, Santo/);

  // "Deshacer" en el aviso lo saca.
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect.poll(async () => (await labels(page)).length).toBe(before.length);

  // Alternativa con teclado: + → "Cierre: al principio".
  await song.hover();
  await song.getByRole("button", { name: "Agregar al servicio" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: /Cierre: al principio/i }).click();
  await expect.poll(async () => (await labels(page)).length).toBe(before.length + 1);
  const kb = await labels(page);
  expect(kb[indexOf(kb, /^H:cierre/i) + 1]).toMatch(/Santo, Santo, Santo/);
});

test("arrastrar desde la página Letras al panel Servicio", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();
  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Mostrar el servicio para arrastrar canciones" }).click();
  const panel = page.getByTestId("letras-service");
  await expect(panel).toBeVisible();
  const n = await panel.locator("li").count();
  const song = page.locator("li", { has: page.getByRole("button", { name: /Santo, Santo, Santo/ }) }).first();
  await dragTo(page, song, panel, 0.95);
  await expect(panel.locator("li")).toHaveCount(n + 1);
  await expect(panel.locator("li").last()).toContainText("Santo, Santo, Santo");
});

test("arrastrar con el dedo (tablet)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();
  await page.getByRole("tab", { name: "Letras" }).click();
  const before = (await labels(page)).length;
  const a = (await page.locator("[data-song-row]").first().boundingBox())!;
  const b = (await page.locator('[data-tour="service"]').boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const [x0, y0] = [a.x + 40, a.y + a.height / 2];
  const [x1, y1] = [b.x + b.width / 2, b.y + b.height - 15];
  await touch("touchStart", x0, y0);
  await page.waitForTimeout(400); // mantener apretado
  for (let i = 1; i <= 15; i++) await touch("touchMove", x0 + ((x1 - x0) * i) / 15, y0 + ((y1 - y0) * i) / 15);
  await touch("touchEnd", x1, y1);
  await expect.poll(async () => (await labels(page)).length).toBe(before + 1);
  await context.close();
});
