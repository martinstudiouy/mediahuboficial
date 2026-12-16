import { join } from "node:path";
import { expect, test } from "@playwright/test";

const fixture = (name: string) => join(__dirname, "fixtures/bibles", name);

test("importar una Biblia: vista previa, guardar, usarla en Biblia y en la cabina, renombrar y borrar", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/biblia");
  await page.getByRole("button", { name: "Importar versión" }).click();
  const dialog = page.getByRole("dialog");

  // Un archivo que no es una Biblia da un error claro.
  await dialog.getByLabel("Elegir archivo de Biblia").setInputFiles({ name: "nada.xml", mimeType: "text/xml", buffer: Buffer.from("<html><body/></html>") });
  await expect(dialog.getByRole("alert")).toContainText("No reconocemos el formato");

  // Zefania: vista previa con nombre, abreviatura, idioma, conteos y libros faltantes.
  await dialog.getByLabel("Elegir archivo de Biblia").setInputFiles(fixture("zefania.xml"));
  await expect(dialog.getByTestId("bible-preview")).toBeVisible();
  await expect(dialog.getByLabel("Nombre")).toHaveValue("Biblia de Prueba Zefania");
  await expect(dialog.getByLabel("Abreviatura")).toHaveValue("BPZ");
  await expect(dialog.getByTestId("bible-books")).toHaveText("2 de 66 libros");
  await expect(dialog.getByTestId("bible-verses")).toHaveText("4 versículos");
  await expect(dialog.getByTestId("bible-missing")).toContainText("Faltan 64 libros");
  await expect(dialog).toContainText("Tobías");

  // Sin confirmar los derechos no se puede guardar.
  const save = dialog.getByRole("button", { name: "Guardar versión" });
  await expect(save).toBeDisabled();
  await dialog.getByLabel("Abreviatura").fill("PRUEBA");
  await dialog.getByRole("checkbox").check();
  await save.click();

  // Queda elegida y se lee el pasaje desde IndexedDB.
  await expect(dialog).toBeHidden();
  await expect(page.locator("#bible-v")).toHaveValue(/^imp-/);
  await page.locator("#bible-q").fill("Jn 3:16");
  await expect(page.getByText("Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito.").first()).toBeVisible();
  await expect(page.locator("p", { hasText: "Biblia de Prueba Zefania" })).toBeVisible();

  // Sigue después de recargar (offline en el equipo).
  await page.reload();
  await page.locator("#bible-q").fill("Jn 3:17");
  await expect(page.getByText(/no envió Dios a su Hijo al mundo para condenar/).first()).toBeVisible();

  // Aparece en el selector de la cabina.
  await page.goto("/app");
  await page.getByRole("tab", { name: "Biblia" }).click();
  await expect(page.getByLabel("Versión").locator("option", { hasText: "PRUEBA · Biblia de Prueba Zefania" })).toHaveCount(1);

  // Renombrar y borrar.
  await page.goto("/app/biblia");
  await page.getByRole("button", { name: "Importar versión" }).click();
  const row = dialog.getByTestId("imported-bible");
  await expect(row).toContainText("Biblia de Prueba Zefania");
  await row.getByRole("button", { name: "Renombrar" }).click();
  await row.getByLabel("Nombre").fill("Mi Biblia");
  await row.getByRole("button", { name: "Guardar" }).click();
  await expect(row).toContainText("Mi Biblia");
  await row.getByRole("button", { name: "Borrar versión" }).click();
  await row.getByRole("button", { name: /Borrar/ }).click();
  await expect(dialog.getByTestId("imported-bible")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bible-v")).toHaveValue("rv1909");
});

test("importar USFM, CSV y XML tipo Beblia", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/biblia");
  await page.getByRole("button", { name: "Importar versión" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Elegir archivo de Biblia").setInputFiles(fixture("biblia.csv"));
  await expect(dialog.getByTestId("bible-verses")).toHaveText("2 versículos");
  await expect(dialog).toContainText("CSV");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await dialog.getByLabel("Elegir archivo de Biblia").setInputFiles(fixture("juan.usfm"));
  await expect(dialog).toContainText("USFM");
  await expect(dialog.getByTestId("bible-books")).toHaveText("1 de 66 libros");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await dialog.getByLabel("Elegir archivo de Biblia").setInputFiles(fixture("beblia.xml"));
  await expect(dialog).toContainText("XML (libro, capítulo, versículo)");
  await expect(dialog.getByTestId("bible-verses")).toHaveText("3 versículos");
  await expect(dialog.getByTestId("bible-books")).toHaveText("2 de 66 libros");
});
