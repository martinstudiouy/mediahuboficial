import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const DIR = join(__dirname, "fixtures/import");

test("importadores: lote con vista previa, informe de errores e importación", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/letras");

  await page.getByRole("button", { name: "Importar canciones" }).click();
  await page.getByRole("tab", { name: "Desde archivo" }).click();
  const files = readdirSync(DIR).map((f) => join(DIR, f));
  await page.getByLabel("Elegir archivos para importar").setInputFiles(files);

  const list = page.getByRole("list", { name: "Canciones encontradas" });
  await expect(list.getByRole("listitem")).toHaveCount(21, { timeout: 15000 });
  for (const title of ["Gracia Admirable PP7", "Canción A", "Cuán Grande FreeShow", "Santo Holyrics", "Alabaré EW", "Programa EWSX", "Grande OS", "Cristo vive ChordPro", "Usr Song", "Ao Único RW"]) {
    await expect(list.getByText(title, { exact: true }).first()).toBeVisible();
  }
  // Errores por archivo, sin frenar el lote.
  const alert = page.getByRole("alert").filter({ hasText: "archivos con problemas" });
  await expect(alert).toContainText("roto.pro6");
  await expect(alert).toContainText("binario.bin");

  // Vista previa de la letra.
  await list.getByText("Gracia Admirable PP7", { exact: true }).first().click();
  await expect(page.getByText("Coro tercera")).toBeVisible();
  await expect(page.getByText("Tipografía detectada: Montserrat")).toBeVisible();

  // Informe descargable.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar informe" }).click();
  expect((await download).suggestedFilename()).toBe("informe-importacion.txt");

  // Desmarcar una y traer el resto.
  await page.getByRole("checkbox", { name: "Importar Usr Song" }).uncheck();
  await page.getByRole("button", { name: "Importar 20 canciones" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText(/Canciones: 2[01] \/ 50/)).toBeVisible(); // 20 (+1 si ya se cargó la de ejemplo)
  await expect(page.getByText("Usr Song")).toHaveCount(0);
});
