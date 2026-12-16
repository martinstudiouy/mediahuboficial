import { expect, test } from "@playwright/test";

const LYRICS = `Verso 1
Cuán grande es Él
mi Dios y Rey

Coro
Mi corazón entona la canción
cuán grande es Él`;

test("cabina: fondo en vivo, anuncios en rotación, escenario y control remoto", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Importar canciones" }).click();
  await page.getByLabel("Título").fill("Cuán grande es Él");
  await page.getByLabel("Pegar texto", { exact: true }).fill(LYRICS);
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByText("Guardado en este equipo")).toBeVisible();

  const output = await context.newPage();
  await output.goto("/present");
  const stage = await context.newPage();
  await stage.goto("/stage");
  const remote = await context.newPage();
  await remote.goto("/remote");

  await page.goto("/app");
  await page.getByRole("tab", { name: "Letras" }).click();
  await page.getByRole("button", { name: "Agregar al servicio" }).first().click();
  await page.getByRole("menuitem", { name: "Al final del servicio" }).click();
  // Grilla con etiquetas de grupo y chips de sección.
  await expect(page.getByRole("button", { name: /Verso 1 Cuán grande es Él/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Coro", exact: true })).toBeVisible();

  // Fondo en vivo: doble clic en un loop de la biblioteca (pestaña Medios) lo dibuja en la salida.
  await page.getByRole("tab", { name: "Medios" }).click();
  await page.locator('[data-tour="library-media"]').getByRole("button", { name: /^Aurora/ }).dblclick();
  await expect(output.locator("canvas")).toHaveCount(1);

  // Al aire + escenario muestra ahora y lo que sigue.
  await page.locator("body").press("Space");
  await expect(output.getByText("mi Dios y Rey")).toBeVisible();
  await expect(stage.getByText(/mi Dios y Rey/)).toBeVisible();
  await expect(stage.getByText(/Mi corazón entona la canción/)).toBeVisible();

  // Control remoto (otra pestaña): siguiente.
  await remote.getByRole("button", { name: "Siguiente" }).click();
  await expect(output.getByText("Mi corazón entona la canción")).toBeVisible();

  // Mensaje al escenario.
  await page.getByLabel("Mensaje al escenario").fill("Repetir coro");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(stage.getByText("Repetir coro")).toBeVisible();

  // Anuncios: crear una rotación y reproducirla.
  await page.goto("/app/anuncios");
  await page.getByRole("button", { name: "Nueva rotación" }).first().click();
  // Esperar a que el editor muestre la rotación nueva (puede haber una de ejemplo con título).
  await expect(page.getByLabel("Título")).toHaveValue("");
  await page.getByLabel("Título").fill("Retiro de jóvenes");
  await page.getByLabel("Texto", { exact: true }).fill("Sábado 18:00");
  await page.getByRole("button", { name: "Reproducir en bucle" }).click();
  await expect(output.getByText("Retiro de jóvenes")).toBeVisible();
  await page.getByRole("button", { name: "Detener" }).click();

  // Creador de loops: guardar uno nuevo.
  await page.goto("/app/medios");
  await page.getByRole("button", { name: "Olas" }).first().click();
  await page.getByLabel("Nombre").fill("Olas del domingo");
  await page.getByRole("button", { name: "Guardar loop" }).click();
  await expect(page.getByText("Olas del domingo").first()).toBeVisible();
});
