import { expect, test } from "@playwright/test";

test("portada pública: secciones, precios mensual/anual, preguntas y llamado a Google", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Mediahub: software de proyección para iglesias");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/og\.png$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("El culto en pantalla");

  for (const h of ["Del sábado al domingo en cuatro pasos", "Todo lo que se proyecta, en un solo lugar", "Empezá gratis y crecé cuando lo necesites", "Lo que todos preguntan antes de empezar"]) {
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
  }
  for (const id of ["letras", "biblia", "anuncios", "loops", "marca", "transiciones", "escenario", "remoto", "offline", "ia"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
  // Las capturas son reales y cargan.
  const img = page.getByRole("img", { name: "Editor de letras con el panel de estilo abierto" });
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

  // Precios: mensual por defecto, anual con el total del año.
  await page.locator("#precios").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("price-premium").locator("[data-value]")).toHaveText("USD 8");
  await expect(page.getByTestId("price-pro").locator("[data-value]")).toHaveText("USD 20");
  await page.getByRole("button", { name: /Anual/ }).click();
  await expect(page.getByTestId("price-premium").locator("[data-value]")).toHaveText("USD 80");
  await expect(page.getByTestId("price-pro").locator("[data-value]")).toHaveText("USD 200");
  await expect(page.getByTestId("price-free").locator("[data-value]")).toHaveText("USD 0");

  // Testimonios marcados como ejemplo.
  await expect(page.getByText("Ejemplo", { exact: true })).toHaveCount(3);

  // Preguntas: se abren al tocarlas.
  await page.getByText("¿Funciona si se corta internet en medio del culto?").click();
  await expect(page.getByText(/Las canciones, la Biblia y tus medios quedan guardados/)).toBeVisible();

  // En modo local, el llamado principal lleva al inicio de sesión.
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole("button", { name: "Empezar gratis con Google" }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

test("portada: robots y sitemap", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /app");
  expect(robots).toContain("sitemap.xml");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>");
});

test("portada: visor de capturas con flechas y Esc, y reducir movimiento", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const open = page.getByRole("button", { name: /Ampliar captura: Editor de letras/ });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const first = await dialog.getAttribute("aria-label");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).not.toHaveAttribute("aria-label", first ?? "");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAttribute("aria-label", first ?? "");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  // Con reducir movimiento, el título y las capturas se ven sin animar.
  const anim = await page.locator(".word-in").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe("none");
});
