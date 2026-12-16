import { expect, test } from "@playwright/test";

test("2.0 fase 2: transición general, por ítem y por diapositiva", async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem("mediahub-tour-done", "1"); localStorage.setItem("mediahub-demo", "1"); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("button", { name: /Santo, Santo, Santo/ }).first()).toBeVisible();

  const output = await context.newPage();
  await output.goto("/present");

  // Selector rápido en la salida: "Disolver".
  const quick = page.getByRole("group", { name: "Transición de la salida" });
  await quick.getByRole("button", { name: "Disolver" }).click();
  await expect(quick.getByRole("button", { name: "Disolver" })).toHaveAttribute("aria-pressed", "true");

  // Las transiciones con movimiento son de Premium (modo local = plan gratuito).
  await quick.getByRole("button", { name: "Transición de la salida" }).click();
  const panel = page.getByRole("dialog", { name: "Transición de la salida" });
  await expect(panel.getByRole("button", { name: "Zoom" })).toBeDisabled();
  await panel.getByLabel("Duración").fill("1");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  // Al aire con la transición general.
  await page.getByRole("button", { name: /Santo, Santo, Santo/ }).first().click();
  await page.getByRole("button", { name: /Estrofa 1|Verso 1/ }).first().click();
  await expect(output.locator('[data-transition="dissolve"]').last()).toBeVisible();

  // Transición propia del ítem: "Por negro".
  await page.getByRole("button", { name: "Transición de este ítem" }).click();
  await page.getByRole("dialog", { name: "Transición de este ítem" }).getByRole("button", { name: "Por negro" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Transición de este ítem" })).toHaveText(/Por negro/);
  await page.getByRole("button", { name: /^Verso 1 ¡Santo! ¡Santo! ¡Santo! Te adoro/ }).click();
  await expect(output.locator('[data-transition="through-black"]').last()).toBeVisible();

  // Transición de una diapositiva: clic derecho → "Corte".
  const slide = page.getByRole("button", { name: /^Verso 1 ¡Santo! ¡Santo! ¡Santo! Señor/ });
  await slide.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Transición de esta diapositiva…" }).click();
  await page.getByRole("dialog", { name: "Transición de esta diapositiva" }).getByRole("button", { name: "Corte" }).click();
  await page.keyboard.press("Escape");
  await expect(slide).toContainText("Corte");
  await expect(page.getByRole("button", { name: /Te adoro/ })).not.toContainText("Corte");
  await slide.click();
  await expect(output.locator('[data-transition="cut"]').last()).toBeVisible();

  // Se recuerda en el servicio: al recargar, el ítem sigue con su transición.
  await page.reload();
  await page.getByRole("button", { name: /Santo, Santo, Santo/ }).first().click();
  await expect(page.getByRole("button", { name: "Transición de este ítem" })).toHaveText(/Por negro/);
});
