import { expect, test } from "@playwright/test";

const LYRICS = `Verso 1
Uno dos tres
Cuatro cinco seis
Siete ocho nueve
Diez once doce`;

test("editor de letras: tipografía, estilos por nivel, dividir/unir, edición directa y deshacer", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Importar canciones" }).click();
  await page.getByLabel("Título").fill("Prueba de estilo");
  await page.getByLabel("Pegar texto", { exact: true }).fill(LYRICS);
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue("Prueba de estilo");

  const editor = page.getByRole("complementary", { name: "Editor de estilo" });
  const preview = editor.locator("[data-slide-text]").first();
  const slides = editor.getByRole("listbox", { name: "Diapositivas de la canción" }).getByRole("option");
  await expect(slides).toHaveCount(2); // 4 líneas, 2 por diapositiva

  // Canción: tipografía del catálogo completo + negrita.
  await editor.getByRole("button", { name: "Tipografía" }).click();
  await page.getByRole("textbox", { name: "Buscar tipografía…" }).fill("lobster");
  await page.getByRole("option", { name: /^Lobster\b/ }).first().click();
  await expect(preview).toHaveCSS("font-family", /Lobster/);
  await editor.getByRole("button", { name: "Negrita" }).click();
  await expect(preview).toHaveCSS("font-weight", "800");

  // Sección: cursiva (pisa la canción).
  await editor.getByRole("tab", { name: "Sección" }).click();
  await editor.getByRole("button", { name: "Cursiva" }).click();
  await expect(preview).toHaveCSS("font-style", "italic");

  // Diapositiva 2: color propio y fondo de texto; la 1 no cambia.
  await slides.nth(1).click();
  await editor.getByRole("tab", { name: "Diapositiva" }).click();
  await editor.getByRole("button", { name: "#ff7a59" }).click();
  await expect(preview).toHaveCSS("color", "rgb(255, 122, 89)");
  await expect(slides.nth(1).getByLabel("Tiene estilo propio")).toBeVisible();
  await slides.nth(0).click();
  await expect(preview).not.toHaveCSS("color", "rgb(255, 122, 89)");
  await expect(preview).toHaveCSS("font-style", "italic");

  // Dividir la primera (2 líneas → 1 + 1): [Uno] [Cuatro, Siete] [Diez].
  await editor.getByRole("button", { name: "Dividir" }).click();
  await expect(slides).toHaveCount(3);
  // Unir con la siguiente: [Uno, Cuatro, Siete] [Diez] (la sección pasa a 3 líneas por diapositiva).
  await editor.getByRole("button", { name: "Unir con la siguiente" }).click();
  await expect(slides).toHaveCount(2);
  await expect(preview).toContainText("Siete ocho nueve");

  // Edición directa sobre la diapositiva.
  await editor.getByRole("button", { name: "Editar texto" }).click();
  const inline = editor.getByRole("textbox", { name: "Editar texto de la diapositiva" });
  await inline.fill("Hola mundo\nSegunda línea\nTercera");
  await inline.press("Control+Enter");
  await expect(preview).toContainText("Hola mundo");
  await expect(page.getByRole("textbox").filter({ hasText: "Hola mundo" })).toHaveCount(1);

  // Deshacer vuelve el texto anterior; rehacer lo repone.
  await page.waitForTimeout(800);
  await editor.getByRole("button", { name: "Deshacer" }).click();
  await expect(preview).toContainText("Uno dos tres");
  await editor.getByRole("button", { name: "Rehacer" }).click();
  await expect(preview).toContainText("Hola mundo");

  // Se guarda: al recargar sigue todo.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(editor.locator("[data-slide-text]").first()).toHaveCSS("font-family", /Lobster/);
  await expect(editor.locator("[data-slide-text]").first()).toContainText("Hola mundo");
  await expect(slides.nth(1).getByLabel("Tiene estilo propio")).toBeVisible();

  // En la cabina, la diapositiva usa el estilo.
  await page.goto("/app");
  await page.getByRole("button", { name: "Agregar al servicio" }).first().click();
  await page.getByRole("menuitem", { name: "Al final del servicio" }).click();
  const grid = page.locator("[data-tour=slides] [data-slide-text]").first();
  await expect(grid).toHaveCSS("font-family", /Lobster/);
});
