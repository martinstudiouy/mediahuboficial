import { expect, test } from "@playwright/test";

test("la cabina abre y guarda sin conexión (Service Worker + IndexedDB)", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Espera a que el Service Worker tome control y precachee el shell.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.goto("/app/biblia");
  await expect(page.getByRole("heading", { name: "Juan 3:16-18" })).toBeVisible();

  await context.setOffline(true);
  await page.goto("/app/letras");
  await page.getByRole("button", { name: "Nueva canción" }).first().click();
  await page.getByRole("textbox", { name: "Título" }).fill("Canción sin internet");
  await page.waitForTimeout(700); // debounce de autoguardado

  await page.reload();
  await expect(page.getByRole("button", { name: /Canción sin internet/ })).toBeVisible();

  // La Biblia ya cargada sigue disponible.
  await page.goto("/app/biblia");
  await expect(page.getByText(/de tal manera amó Dios al mundo/).first()).toBeVisible();
  await context.setOffline(false);
});
