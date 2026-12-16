import { expect, test, type Locator, type Page } from "@playwright/test";

/** Arrastra con el mouse (dnd-kit necesita varios movimientos). */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 6, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 4, { steps: 12 });
  await page.mouse.up();
}

test("servicios: crear, renombrar, colorear, reordenar y borrar secciones e ítems", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/servicios");

  // Servicio nuevo (no el de ejemplo).
  await page.getByRole("button", { name: "Nuevo", exact: true }).click();
  const title = page.getByLabel("Nombre del servicio");
  await title.fill("Culto de prueba");

  const list = page.locator("ol").first();
  const addSection = async (name: string) => {
    await page.getByRole("button", { name: "Sección", exact: true }).click();
    await page.getByLabel("Nombre de la sección").fill(name);
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(list.locator(`input[aria-label="Encabezado"][value="${name}"]`)).toHaveCount(1);
  };
  await addSection("Alabanza");
  await page.getByRole("button", { name: "Título", exact: true }).click();
  await page.getByPlaceholder("Bienvenidos").fill("Bienvenida");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await addSection("Palabra");
  await page.getByRole("button", { name: "Nota", exact: true }).click();
  await page.getByPlaceholder("Texto para proyectar").fill("Ofrenda");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await addSection("Cierre");

  const headers = list.locator('input[aria-label="Encabezado"]');
  await expect(headers).toHaveCount(3);

  // Renombrar.
  await headers.nth(1).fill("Predicación");
  await headers.nth(1).press("Enter");
  await expect(headers.nth(1)).toHaveValue("Predicación");

  // Colorear con la paleta.
  const section2 = list.locator("[data-section]").nth(1);
  await section2.getByRole("button", { name: "Color de la sección" }).click();
  await section2.getByRole("option", { name: "#ffd60a" }).click();
  await expect(section2).toHaveAttribute("data-color", "#ffd60a");

  // Reordenar: "Cierre" arrastrado arriba de "Alabanza".
  await drag(page, list.locator("[data-section]").nth(2).getByRole("button", { name: "Reordenar" }), list.locator("[data-section]").nth(0));
  await expect(headers.nth(0)).toHaveValue("Cierre");

  // Borrar un ítem y una sección.
  const note = list.getByRole("listitem").filter({ hasText: "Ofrenda" });
  await note.hover();
  await note.getByRole("button", { name: "Quitar" }).click();
  await expect(list.getByText("Ofrenda")).toHaveCount(0);
  const cierre = list.locator("[data-section]").filter({ has: page.locator('input[value="Cierre"]') });
  await cierre.hover();
  await cierre.getByRole("button", { name: "Quitar" }).click();
  await expect(headers).toHaveCount(2);

  // Se guarda: después de recargar sigue igual.
  await page.reload();
  await page.getByRole("button", { name: /Culto de prueba/ }).click();
  await expect(headers).toHaveCount(2);
  await expect(headers.nth(0)).toHaveValue("Alabanza");
  await expect(headers.nth(1)).toHaveValue("Predicación");
  await expect(list.getByText("Bienvenida")).toBeVisible();
  await expect(list.locator("[data-section]").nth(1)).toHaveAttribute("data-color", "#ffd60a");

  // Y queda pendiente de sincronizar con la nube con las secciones adentro.
  const stored = await page.evaluate(
    () =>
      new Promise<{ kinds: string[]; dirty: number }>((resolve) => {
        const req = indexedDB.open("mediahub");
        req.onsuccess = () => {
          const all = req.result.transaction("services").objectStore("services").getAll();
          all.onsuccess = () => {
            const s = (all.result as Array<{ title: string; items: Array<{ kind: string }>; _dirty: number }>).find((x) => x.title === "Culto de prueba")!;
            resolve({ kinds: s.items.map((i) => i.kind), dirty: s._dirty });
          };
        };
      }),
  );
  expect(stored.kinds).toEqual(["header", "title", "header"]);
  expect(stored.dirty).toBe(1);

  // En la cabina el servicio muestra sus secciones y se puede sumar otra.
  await page.getByRole("button", { name: "Presentar" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("button", { name: "Agregar sección al servicio" }).click();
  await expect(page.getByRole("combobox", { name: "Servicios" }).locator("option:checked")).toHaveText(/Culto de prueba/);
  await expect(page.locator('input[aria-label="Encabezado"][value="Nueva sección"]').first()).toBeVisible();
  await expect(page.locator('input[aria-label="Encabezado"][value="Predicación"]').first()).toBeVisible();
});
