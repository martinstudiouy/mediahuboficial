import { expect, test } from "@playwright/test";

test("2.0 fase 3: el kit de marca cambia lo que ya está creado", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();

  const output = await context.newPage();
  await output.goto("/present");

  // La canción del culto de ejemplo, al aire con el estilo de fábrica.
  await page.getByRole("button", { name: /Santo, Santo, Santo/ }).first().click();
  await page.getByRole("button", { name: /^Verso 1 ¡Santo! ¡Santo! ¡Santo! Señor/ }).click();
  const line = output.getByText("¡Santo! ¡Santo! ¡Santo! Señor omnipotente,");
  await expect(line).toBeVisible();
  await expect(line).toHaveCSS("text-transform", "none");

  // Ajustes → Marca.
  await page.goto("/app/ajustes");
  await page.getByTestId("brand-card").click();
  await expect(page.getByRole("heading", { name: "Marca" })).toBeVisible();

  // En Free, sacar la paleta de una imagen es Premium.
  await expect(page.getByRole("button", { name: "Sacar de una imagen" })).toBeDisabled();

  // Tipografía de texto, mayúsculas y color primario en las letras.
  await page.locator("#font-body").selectOption("google:Lora");
  await page.getByRole("tab", { name: "Letras" }).click();
  await page.getByLabel("Mayúsculas").check();
  await page.getByLabel("Color", { exact: true }).selectOption("primary");
  await page.getByLabel("Primario (hex)").fill("#ff3b30");

  const preview = page.getByTestId("brand-preview-lyrics").getByText("Cuán grande es Él");
  await expect(preview).toHaveCSS("font-family", /Lora/);
  await expect(page.getByText("Guardado", { exact: true })).toBeVisible();

  // La salida toma el kit sin volver a mandar la diapositiva.
  await expect(line).toHaveCSS("text-transform", "uppercase");
  await expect(line).toHaveCSS("font-family", /Lora/);
  await expect(line).toHaveCSS("color", "rgb(255, 59, 48)");

  // Se recuerda al recargar.
  await page.reload();
  await expect(page.locator("#font-body")).toHaveValue("google:Lora");
});
