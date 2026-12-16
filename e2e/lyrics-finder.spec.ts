import { expect, test } from "@playwright/test";

const RESULTS = {
  results: [
    { id: "lrclib:1", title: "Canción Abierta", artist: "Banda Libre", album: "Álbum", lyrics: "Primera estrofa\nsegunda línea\n\nCoro abierto\ncoro final" },
    { id: "lrclib:2", title: "Otra", artist: "Otro", album: "", lyrics: "x" },
  ],
};

test("buscador de letras: buscar, agregar a la biblioteca y licencia CCLI en la última diapositiva", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  // La consulta real pasa por el servidor hacia LRCLIB; en la prueba se simula la respuesta.
  await page.route("**/api/lyrics/search?**", (route) => route.fulfill({ json: RESULTS }));
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Licencia de la iglesia.
  await page.goto("/app/ajustes/marca");
  await page.getByRole("textbox", { name: "Número de licencia" }).fill("998877");
  await page.waitForTimeout(900);

  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Buscar letras" }).click();
  const dialog = page.getByRole("dialog", { name: "Buscar letras" });
  await expect(dialog).toContainText("Licencia CCLI de la iglesia: 998877");
  await dialog.getByRole("textbox", { name: "Título, artista o frase de la letra" }).fill("abierta");
  await dialog.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(dialog.getByRole("region", { name: "Letra encontrada" })).toContainText("Coro abierto");
  await dialog.getByRole("button", { name: "Agregar a la biblioteca" }).click();

  // Pasa al importador con título, autor y letra; se completa el CCLI.
  const imp = page.getByRole("dialog", { name: "Importar canciones" });
  await expect(imp.getByLabel("Título")).toHaveValue("Canción Abierta");
  await expect(imp.getByLabel("Autor")).toHaveValue("Banda Libre");
  await expect(imp.getByLabel("Pegar texto", { exact: true })).toHaveValue(/Coro abierto/);
  await imp.getByLabel("CCLI").fill("4455");
  await imp.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue("Canción Abierta");
  await expect(page.getByLabel("CCLI")).toHaveValue("4455");

  // La última diapositiva muestra la licencia.
  const editor = page.getByRole("complementary", { name: "Editor de estilo" });
  const slides = editor.getByRole("listbox", { name: "Diapositivas de la canción" }).getByRole("option");
  await expect(slides.last()).toContainText("Licencia CCLI 998877");
  await expect(slides.first()).toContainText("CCLI 4455");
});
