import { expect, test } from "@playwright/test";

test("cuenta nueva: arranca vacía, sin culto, canciones, anuncios ni loops de ejemplo", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("button", { name: "Saltar" }).click();
  await page.waitForTimeout(1500);
  const counts = await page.evaluate(
    () =>
      new Promise<Record<string, number>>((resolve) => {
        const req = indexedDB.open("mediahub");
        req.onsuccess = () => {
          const db = req.result;
          const names = ["songs", "services", "loops", "decks"].filter((n) => db.objectStoreNames.contains(n));
          const tx = db.transaction(names, "readonly");
          const out: Record<string, number> = {};
          names.forEach((n) => (tx.objectStore(n).count().onsuccess = (e) => (out[n] = (e.target as IDBRequest<number>).result)));
          tx.oncomplete = () => resolve(out);
        };
      }),
  );
  expect(counts).toEqual({ songs: 0, services: 0, loops: 0, decks: 0 });
  await page.goto("/app/letras");
  await expect(page.getByText("Santo, Santo, Santo")).toHaveCount(0);
});

test("2.0 fase 1: culto de ejemplo, secciones, biblioteca con carpetas y arrastrar al servicio", async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem("mediahub-demo", "1"));
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Recorrido de bienvenida la primera vez.
  await expect(page.getByText("Paso 1 de 5")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).last().click();
  await expect(page.getByText("2. La biblioteca")).toBeVisible();
  await page.getByRole("button", { name: "Saltar" }).click();

  // Culto de ejemplo con secciones.
  await expect(page.getByRole("textbox", { name: "Encabezado" }).first()).toHaveValue("Bienvenida");
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();

  const output = await context.newPage();
  await output.goto("/present");
  const stage = await context.newPage();
  await stage.goto("/stage");

  // Siguiente salta las secciones: la primera diapositiva es el anuncio, luego el loop.
  await page.locator("body").press("Space");
  await expect(output.getByText("¡Bienvenidos!")).toBeVisible();
  const sectionToggle = page.getByLabel("Mostrar la sección en el escenario");
  await sectionToggle.check();
  await expect(stage.getByTestId("stage-section")).toHaveText(/Bienvenida/);
  await sectionToggle.blur();
  await page.keyboard.press("Space");
  await expect(output.locator("canvas")).toHaveCount(1);
  await expect(output.getByText("Bienvenida")).toHaveCount(0);
  await expect(stage.getByTestId("stage-section")).toHaveText(/Alabanza/);

  // Plegar una sección oculta sus ítems.
  await page.getByRole("button", { name: "Plegar sección" }).nth(1).click();
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Expandir sección" }).click();
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();

  // Biblioteca: pestaña Medios con carpetas de fábrica.
  await page.getByRole("tab", { name: "Medios" }).click();
  const lib = page.locator('[data-tour="library-media"]');
  await expect(lib.getByRole("button", { name: "Fondos" })).toBeVisible();
  await expect(lib.getByRole("button", { name: "Eventos" })).toBeVisible();

  // Crear carpeta y mover un loop con el menú contextual.
  await lib.getByRole("button", { name: "Nueva carpeta" }).click();
  await lib.getByLabel("Nombre de la carpeta").fill("Navidad");
  await lib.getByLabel("Nombre de la carpeta").press("Enter");
  await expect(lib.getByRole("button", { name: "Navidad", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(lib.getByText("Esta carpeta está vacía")).toBeVisible();
  await lib.getByRole("button", { name: "Todo", exact: true }).click();
  await lib.getByRole("button", { name: /^Olas/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Mover a carpeta" }).hover();
  await page.getByRole("menuitem", { name: "Navidad" }).click();
  await lib.getByRole("button", { name: "Navidad", exact: true }).click();
  await expect(lib.getByRole("button", { name: /^Olas/ })).toBeVisible();

  // Arrastrar el loop desde la biblioteca al servicio lo agrega.
  const before = await page.locator('[data-tour="service"] li').count();
  {
    const a = (await lib.getByRole("button", { name: /^Olas/ }).boundingBox())!;
    const b = (await page.locator('[data-tour="service"]').boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height - 20, { steps: 15 });
    await page.mouse.up();
  }
  await expect(page.locator('[data-tour="service"] li')).toHaveCount(before + 1);

  // Ayuda con "?".
  await page.locator("body").press("?");
  await expect(page.getByRole("dialog", { name: "Ayuda y atajos" })).toBeVisible();
});
