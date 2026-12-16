import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => {
    localStorage.setItem("mediahub-tour-done", "1");
    localStorage.setItem("mediahub-demo", "1");
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("escena: degradé, animación encima (Premium), stickers y cuenta regresiva en la salida", async ({ page }) => {
  const output = page.locator('[data-tour="output"]');
  await page.getByRole("tab", { name: "Escena" }).click();

  // Fondo: un degradé va al aire; tocarlo de nuevo lo quita.
  await page.locator('[data-gradient="royal"]').click();
  await expect(page.locator('[data-gradient="royal"]')).toHaveAttribute("aria-pressed", "true");

  // Animación encima: en Free pide Premium.
  await page.locator('[data-overlay="dust"]').click();
  await expect(page.getByTestId("upsell")).toBeVisible();
  await page.keyboard.press("Escape");

  // Stickers: se suman a la salida y se quitan.
  await page.getByRole("tab", { name: "Stickers" }).click();
  await page.locator('[data-sticker-pick="amen"]').click();
  await page.locator('[data-sticker-pick="dove"]').click();
  await expect(output.locator('[data-sticker="amen"]').first()).toBeVisible();
  await expect(output.locator('[data-sticker="dove"]').first()).toBeVisible();
  await expect(page.getByTestId("placed-stickers").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Quitar todos" }).click();
  await expect(output.locator("[data-sticker]")).toHaveCount(0);

  // Cuenta regresiva: plantilla anillo, 2 minutos.
  await page.getByRole("tab", { name: "Cuenta regresiva" }).click();
  await page.locator('[data-countdown-template="ring"]').click();
  await page.getByLabel("Minutos (mm:ss)").fill("2:00");
  await page.getByRole("button", { name: "Proyectar cuenta regresiva" }).click();
  await expect(output.locator('[data-countdown="ring"]').first()).toBeVisible();
  await expect(page.getByTestId("countdown-left")).toHaveText(/^(2:00|1:5\d)$/);
  // Cambiar de plantilla en vivo.
  await page.locator('[data-countdown-template="corner"]').click();
  await expect(output.locator('[data-countdown="corner"]').first()).toBeVisible();
  await page.getByRole("button", { name: "Quitar" }).last().click();
  await expect(output.locator("[data-countdown]")).toHaveCount(0);
});

test("anuncios: plantilla worship con fondo y stickers; letras: plantillas de estilo", async ({ page }) => {
  await expect(page.getByText("Anuncios de bienvenida").first()).toBeVisible();
  await page.goto("/app/anuncios");
  await page.getByTestId("ann-templates").click();
  await page.locator('[data-ann-template="offering"]').click();
  await expect(page.getByLabel("Título")).toHaveValue("Tiempo de ofrenda");
  await expect(page.locator("#ann-bg")).toHaveValue("grad:goldenHour");
  await expect(page.getByTestId("ann-stickers").getByRole("listitem")).toHaveCount(1);
  await expect(page.locator('[data-sticker="heart"]').first()).toBeVisible();

  // Sumar otro sticker al anuncio.
  await page.getByTestId("ann-stickers").getByRole("button", { name: "Agregar" }).click();
  await page.getByTestId("ann-stickers").getByRole("button", { name: "Amén" }).click();
  await expect(page.getByTestId("ann-stickers").getByRole("listitem")).toHaveCount(2);

  // Letras: la plantilla "Tercio inferior" lleva el texto abajo con fondo.
  await page.goto("/app/letras");
  await page.getByText("Santo, Santo, Santo").first().click();
  const editor = page.getByRole("complementary", { name: "Editor de estilo" });
  await editor.locator('[data-template="lowerThird"]').click();
  await expect(editor.locator('[data-template="lowerThird"]')).toHaveAttribute("aria-pressed", "true");
  await expect(editor.locator("[data-slide-text]").first()).toHaveCSS("font-family", /Inter/);
});
