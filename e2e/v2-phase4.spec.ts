import { expect, test } from "@playwright/test";

test("2.0 fase 4: galería de loops cinematográficos y editor de capas", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/medios");

  // Galería por categorías: Adoración abierta por defecto.
  const gallery = page.getByTestId("cine-gallery");
  // 6 originales + 3 de la fase 2 de mejoras (Unción, Río de vida, Fuego santo).
  await expect(page.getByRole("tab", { name: "Adoración" })).toHaveAttribute("aria-selected", "true");
  await expect(gallery.locator("[data-preset]")).toHaveCount(9);
  await page.getByRole("tab", { name: "Navidad" }).click();
  await expect(gallery.getByText("Noche de paz")).toBeVisible();
  await page.getByRole("tab", { name: "Adoración" }).click();

  // Elegir un preset lo carga en el editor y en la vista previa WebGL.
  await gallery.locator('[data-preset="glory"]').click();
  await expect(page.getByLabel("Nombre")).toHaveValue("Luz de gloria");
  await expect(page.getByTestId("loop-preview").locator("canvas")).toHaveAttribute("data-loop", "cine");
  const editor = page.getByTestId("cine-editor");
  await expect(editor.getByRole("list", { name: "Capas" }).getByRole("listitem")).toHaveCount(2);

  // En el modo local (Free) se puede probar, pero guardar y exportar es Premium.
  await expect(page.getByTestId("cine-locked")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar loop" })).toBeDisabled();

  // Cambiar el estilo de la capa activa cambia sus controles.
  await page.locator("#cine-style").selectOption("shapes");
  await expect(page.locator("#cine-p-shape")).toBeVisible();
  await page.locator("#cine-p-shape").selectOption({ label: "Cruces" });
  await editor.getByText("Acabado").click();
  await expect(editor.getByText("Aberración cromática")).toBeVisible();

  // Los loops clásicos siguen disponibles en Free.
  await page.getByRole("tab", { name: "Clásicos" }).click();
  await page.locator("button[aria-pressed]", { hasText: /^Olas$/ }).click();
  await expect(page.getByTestId("loop-preview").locator("canvas")).toHaveAttribute("data-loop", "classic");
  await expect(page.getByTestId("cine-locked")).toHaveCount(0);
  await page.getByLabel("Nombre").fill("Olas de prueba");
  await page.getByRole("button", { name: "Guardar loop" }).click();
  await expect(page.getByText("Olas de prueba")).toBeVisible();
});
