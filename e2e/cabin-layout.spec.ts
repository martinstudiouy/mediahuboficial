import { expect, test } from "@playwright/test";

const stored = (page: import("@playwright/test").Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mediahub-cabin-layout") ?? "null"));

test("cabina: paneles redimensionables, plegables, presets y diseño guardado", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  const library = page.getByRole("separator", { name: /^Biblioteca/ });
  const service = page.getByRole("separator", { name: /^Panel del servicio/ });
  await expect(library).toBeVisible();
  await expect(page.getByPlaceholder("Buscar…").first()).toBeVisible();

  // La biblioteca llega hasta donde empieza la salida, que ocupa toda la altura.
  const libBox = (await page.locator("[data-panel][id='library'], #library").first().boundingBox())!;
  const outBox = (await page.locator("[data-panel][id='output'], #output").first().boundingBox())!;
  expect(libBox.x + libBox.width).toBeLessThanOrEqual(outBox.x + 1);
  expect(outBox.height).toBeGreaterThan(libBox.y + libBox.height - outBox.y - 2);

  // Teclado: flechas agrandan el servicio.
  const before = (await stored(page))?.h?.service ?? 20;
  await service.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await stored(page))?.h?.service ?? 0).toBeGreaterThan(before + 1);

  // Mouse: arrastrar el divisor de la biblioteca hacia arriba.
  const lib0 = (await stored(page))?.v?.library ?? 34;
  const sb = (await library.boundingBox())!;
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2, sb.y - 120, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await stored(page))?.v?.library ?? 0).toBeGreaterThan(lib0 + 5);

  // Doble clic pliega la biblioteca; Enter la vuelve a abrir.
  await library.dblclick();
  await expect.poll(async () => (await stored(page))?.v?.library).toBe(0);
  await library.focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await stored(page))?.v?.library ?? 0).toBeGreaterThan(5);

  // Preset "Con inspector": aparece el inspector.
  await page.getByRole("button", { name: "Diseño" }).click();
  await page.getByRole("menuitem", { name: "Con inspector" }).click();
  await expect(page.getByRole("region", { name: "Inspector" })).toBeVisible();
  await expect.poll(async () => (await stored(page))?.h?.inspector ?? 0).toBeGreaterThan(10);

  // Se mantiene al recargar.
  await page.reload();
  await expect(page.getByRole("region", { name: "Inspector" })).toBeVisible();

  // Restablecer vuelve al diseño clásico.
  await page.getByRole("button", { name: "Diseño" }).click();
  await page.getByRole("menuitem", { name: "Restablecer diseño" }).click();
  await expect.poll(async () => (await stored(page))?.h?.inspector).toBe(0);
  expect((await stored(page)).v.library).toBeCloseTo(34, 0);
});

test("cabina: en pantallas chicas los paneles se apilan", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("separator", { name: /^Biblioteca/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Siguiente" })).toBeAttached();
});
