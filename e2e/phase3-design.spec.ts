import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => {
    localStorage.setItem("mediahub-tour-done", "1");
    localStorage.setItem("mediahub-demo", "1");
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText("Anuncios de bienvenida").first()).toBeVisible();
});

const selectedX = (page: Page) =>
  page.locator('[data-el-type][data-selected="true"]').evaluate((n) => parseFloat((n as HTMLElement).style.left));

test("lienzo libre: formas, mover con imán, deshacer, alinear, escribir, capas y plantilla propia", async ({ page }) => {
  await page.goto("/app/anuncios");
  // El anuncio de ejemplo pasa al lienzo sin perder su texto.
  await page.getByTestId("open-canvas").click();
  const canvas = page.getByTestId("design-canvas");
  await expect(canvas.getByText("¡Bienvenidos!")).toBeVisible();

  // Una estrella nueva, arrastrada.
  await page.getByTestId("design-add-shape").click();
  await page.locator('[data-shape="star"]').click();
  const star = page.locator('[data-el-type="shape"][data-selected="true"]');
  await expect(star).toBeVisible();
  const x0 = await selectedX(page);
  const b = (await star.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 180, b.y + b.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => selectedX(page)).toBeGreaterThan(x0 + 5);

  // Deshacer y rehacer.
  await page.keyboard.press("Control+z");
  await expect.poll(() => selectedX(page)).toBeCloseTo(x0, 1);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => selectedX(page)).toBeGreaterThan(x0 + 5);

  // Alinear al centro de la página.
  await page.getByTestId("design-align").getByRole("button", { name: "Centro horizontal" }).click();
  await expect.poll(() => page.locator('[data-el-type][data-selected="true"]').evaluate((n) => {
    const s = (n as HTMLElement).style;
    return parseFloat(s.left) + parseFloat(s.width) / 2;
  })).toBeCloseTo(50, 0);

  // Texto nuevo, escrito sobre el lienzo.
  await page.getByTestId("design-add-text").click();
  await page.locator('[data-text-preset="subtitle"]').click();
  await page.locator('[data-el-type="text"][data-selected="true"]').dblclick();
  await expect(page.getByTestId("inline-text")).toBeFocused();
  await page.keyboard.type("Sábado 18 hs");
  await canvas.click({ position: { x: 4, y: 4 } });
  await expect(canvas.getByText("Sábado 18 hs")).toBeVisible();

  // Capas: ocultar la estrella.
  const layers = page.getByTestId("design-layers");
  await expect(layers.getByRole("listitem")).toHaveCount(4);
  await layers.getByRole("listitem").filter({ hasText: "Estrella" }).getByRole("button", { name: "Ocultar" }).click();
  await expect(canvas.locator('[data-el-type="shape"]')).toHaveCount(0);

  // Guardar como plantilla y usarla.
  await page.getByTestId("save-template").click();
  await page.getByTestId("template-name").fill("Bienvenida con fecha");
  await page.getByRole("button", { name: "Guardar" }).click();
  await page.getByTestId("ann-templates").click();
  const mine = page.locator("[data-my-template]");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("Bienvenida con fecha");
  await mine.click();
  await expect(page.getByText("Sábado 18 hs").first()).toBeVisible();
});

test("plantillas de diseño e importar de Canva (PDF de 2 páginas) y salida al aire", async ({ page }) => {
  const output = page.locator('[data-tour="output"]');
  await page.goto("/app/anuncios");
  await page.getByTestId("ann-templates").click();
  await expect(page.locator("[data-design-template]")).toHaveCount(8);
  await page.locator('[data-design-template="event"]').click();
  const canvas = page.getByTestId("design-canvas");
  await expect(canvas.getByText("Sáb 20 · 20:00")).toBeVisible();

  // Importar un PDF exportado de Canva: una diapositiva por página.
  await page.getByTestId("canva-import").click();
  await page.getByTestId("canva-file").setInputFiles(join(__dirname, "fixtures/media/canva-2p.pdf"));
  await expect(page.getByText("Se sumaron 2 diapositivas")).toBeVisible({ timeout: 20_000 });
  await expect(canvas).toBeVisible();
  // El fondo de la diapositiva importada es la página 1 (imagen de la biblioteca).
  await expect(page.locator("#ann-bg option:checked")).toHaveText(/canva-2p 01/);

  // Reproducir: el diseño libre sale al aire.
  await page.getByRole("button", { name: "Reproducir en bucle" }).click();
  await page.goto("/app");
  await expect(output.locator("[data-design]").first()).toBeVisible();
  // En la cabina, el ítem del servicio muestra el diseño libre (no solo el título).
  await expect(page.locator("[data-design]", { hasText: "Sáb 20 · 20:00" }).first()).toBeVisible();
});

test("tercio inferior del orador: mostrar, guardar, ocultar", async ({ page, context }) => {
  const present = await context.newPage();
  await present.goto("/present");
  await page.bringToFront();
  await page.getByRole("tab", { name: "Escena" }).click();
  await page.getByRole("tab", { name: "Tercios" }).click();
  await page.getByTestId("lt-title").fill("Pastor Juan Pérez");
  await page.getByTestId("lt-subtitle").fill("Pastor principal");
  await page.locator('[data-lt-template="pill"]').click();
  await page.getByTestId("lt-show").click();
  await expect(present.locator('[data-lower-third="pill"]')).toContainText("Pastor Juan Pérez");
  await expect(page.getByTestId("lt-on-air")).toContainText("Pastor Juan Pérez");

  await page.getByTestId("lt-save").click();
  await expect(page.getByTestId("lt-saved").getByRole("listitem")).toHaveCount(1);

  await page.getByTestId("lt-hide").click();
  await expect(present.locator("[data-lower-third]")).toHaveCount(0);
  // Desde los guardados, con un toque.
  await page.getByTestId("lt-saved").getByRole("listitem").getByRole("button").last().click();
  await expect(present.locator('[data-lower-third="pill"]')).toBeVisible();
});
