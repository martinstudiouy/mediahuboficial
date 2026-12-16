import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("mediahub-tour-done", "1"));
});

async function enterLocal(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test("plan Free: coronitas en escenario, remoto, nuevo espacio y segunda rotación", async ({ page }) => {
  await enterLocal(page);
  const stage = page.getByRole("button", { name: "Escenario" });
  await expect(stage.locator('[data-crown="premium"]')).toBeVisible();
  await stage.click();
  await expect(page.getByTestId("upsell")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Función Premium");
  await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).first().click();

  // Nuevo espacio: con 1 espacio en Free, la coronita y el aviso de límite.
  await page.getByRole("button", { name: /Mi iglesia/ }).click();
  const item = page.getByRole("menuitem", { name: /Nuevo espacio/ });
  await expect(item.locator("[data-crown]")).toBeVisible();
  await item.click();
  await expect(page.getByRole("note")).toContainText("1 espacio");
  await expect(page.getByTestId("new-workspace").getByRole("button", { name: /Crear/ })).toBeDisabled();
  await page.keyboard.press("Escape");

  // Anuncios: la primera rotación se crea; la segunda pide Premium.
  await page.goto("/app/anuncios");
  const btn = page.getByTestId("new-deck");
  await expect(btn.locator("[data-crown]")).toHaveCount(0);
  await btn.click();
  await expect(btn.locator('[data-crown="premium"]')).toBeVisible();
  await btn.click();
  await expect(page.getByRole("note")).toContainText("1 rotación");
});

test("idiomas: selector en el ingreso y en el menú, y detección del navegador", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByRole("radio", { name: "EN" }).click();
  await expect(page.getByRole("button", { name: "Start on this device" })).toBeVisible();
  await page.getByRole("radio", { name: "PT" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
  await page.getByRole("radio", { name: "ES" }).click();
  await enterLocal(page);
  await page.getByRole("button", { name: /Mi iglesia/ }).click();
  await page.getByRole("radio", { name: "EN" }).click();
  await expect(page.getByRole("link", { name: "Songs" }).first()).toBeVisible();

  // Navegador en portugués sin elección guardada: arranca en portugués.
  const ctx = await browser.newContext({ locale: "pt-BR" });
  const p2 = await ctx.newPage();
  await p2.goto("/login");
  await expect(p2.locator("html")).toHaveAttribute("lang", "pt");
  await ctx.close();
});

test("búsqueda de versículos tolerante a espacios y formatos", async ({ page }) => {
  await enterLocal(page);
  await page.goto("/app/biblia");
  for (const q of ["juan 3 16", "jn3:16", "Juan 3.16", "San Juan 3 16"]) {
    await page.locator("#bible-q").fill(q);
    await expect(page.getByText(/de tal manera amó Dios al mundo/).first()).toBeVisible();
  }
});
