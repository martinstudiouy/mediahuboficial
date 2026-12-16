import { expect, test } from "@playwright/test";

const LYRICS = `Verso 1
Cuán grande es Él
mi Dios y Rey

Coro
Mi corazón entona la canción
cuán grande es Él`;

test("flujo del culto en modo local: letra, servicio, salida y Biblia", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Importar una canción pegando texto.
  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Importar canciones" }).click();
  await page.getByLabel("Título").fill("Cuán grande es Él");
  await page.getByLabel("Pegar texto", { exact: true }).fill(LYRICS);
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue("Cuán grande es Él");
  await expect(page.getByText("Guardado en este equipo")).toBeVisible();

  // Abrir la salida (misma sesión del navegador) y agregar la canción al servicio.
  const output = await context.newPage();
  await output.goto("/present");

  await page.goto("/app");
  await page.getByRole("button", { name: "Agregar al servicio" }).first().click();
  await page.getByRole("menuitem", { name: "Al final del servicio" }).click();
  await expect(page.getByRole("button", { name: /Verso 1 Cuán grande es Él/ })).toBeVisible();

  // Clic en la diapositiva: sale al aire (el culto de ejemplo también está en el servicio).
  await page.getByRole("button", { name: /Verso 1 Cuán grande es Él/ }).first().click();
  await expect(output.getByText("mi Dios y Rey")).toBeVisible();
  await page.locator("body").press("ArrowRight");
  await expect(output.getByText("Mi corazón entona la canción")).toBeVisible();

  // B = negro
  await page.locator("body").press("b");
  await expect(output.getByText("Mi corazón entona la canción")).toBeHidden();
  await page.locator("body").press("b");

  // Biblia: referencia y proyección.
  await page.goto("/app/biblia");
  await page.getByLabel("Referencia o texto").fill("Jn 3:16");
  await expect(page.getByRole("heading", { name: "Juan 3:16" })).toBeVisible();
  await page.getByRole("button", { name: "Proyectar" }).click();
  await expect(output.getByText(/de tal manera amó Dios al mundo/)).toBeVisible();

  // Persistencia: tras recargar, la canción sigue ahí (IndexedDB).
  await page.goto("/app/letras");
  await expect(page.getByRole("button", { name: /Cuán grande es Él/ })).toBeVisible();
});
