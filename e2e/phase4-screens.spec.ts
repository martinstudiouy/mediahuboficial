import { expect, test } from "@playwright/test";
import { seedLive as seed } from "./fixtures/live";

test("la salida proyecta las letras abajo, en verde o transparente desde el engranaje", async ({ context, page }) => {
  await seed(context);
  await page.goto("/present");
  await expect(page.getByText("Cuán grande es Él")).toBeVisible();
  await page.mouse.move(400, 300);
  await page.getByTestId("output-settings").click();
  await page.getByTestId("overlay-bg-green").click();
  await page.getByTestId("overlay-lyrics-lower").click();
  const screen = page.locator("[data-overlay]");
  await expect(screen).toHaveAttribute("data-overlay", "green");
  await expect(screen).toHaveCSS("background-color", "rgb(0, 177, 64)");
  await page.getByTestId("overlay-bg-transparent").click();
  await expect(screen).toHaveAttribute("data-overlay", "transparent");
  await expect(page.locator("[data-lower-band]")).toHaveCount(1);
  // Se recuerda en este equipo.
  await page.reload();
  await expect(page.locator("[data-overlay]")).toHaveAttribute("data-overlay", "transparent");
  await page.mouse.move(420, 320);
  await page.getByTestId("output-settings").click();
  await page.getByTestId("overlay-bg-normal").click();
  await page.getByTestId("overlay-lyrics-normal").click();
  await expect(page.locator("[data-overlay]")).toHaveCount(0);
});

test("pantallas y OBS: coronitas en Free y enlace OBS transparente", async ({ context, page }) => {
  await seed(context);
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.getByTestId("open-screens").click();
  const dialog = page.getByTestId("screens-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Los enlaces necesitan la nube")).toBeVisible();
  await expect(page.getByTestId("screens-kind-screen").locator('[data-crown="premium"]')).toBeVisible();
  await expect(page.getByTestId("screens-kind-obs").locator('[data-crown="pro"]')).toBeVisible();
  await page.getByTestId("screens-kind-obs").click();
  await page.getByTestId("screens-create").click();
  await expect(page.getByTestId("upsell")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("upsell")).toHaveCount(0);
  // Cerrar la ventana con Esc no limpia la salida.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // Sin nube, el enlace muestra la cabina de este mismo navegador (sirve para probar OBS en la misma PC).
  const obs = await context.newPage();
  await obs.goto("/obs?t=3f2b8c1e-1111-4a2b-9c3d-123456789abc");
  await expect(obs.getByTestId("output-status")).toHaveAttribute("data-status", "local");
  await expect(obs.getByText("Cuán grande es Él")).toBeVisible();
  await expect(obs.locator("[data-overlay]")).toHaveAttribute("data-overlay", "transparent");
  expect(await obs.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(obs.getByTestId("output-settings")).toHaveCount(0);
  await expect(obs.getByText("Mensaje interno")).toHaveCount(0);
});
