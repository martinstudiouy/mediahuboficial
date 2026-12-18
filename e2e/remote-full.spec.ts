import { expect, test } from "@playwright/test";

test("control remoto: elige diapositivas del servicio, canciones, Biblia y fondos", async ({ page, context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("mediahub-tour-done", "1");
    localStorage.setItem("mediahub-demo", "1");
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText("Santo, Santo, Santo").first()).toBeVisible();

  const remote = await context.newPage();
  await remote.setViewportSize({ width: 400, height: 860 });
  await remote.goto("/remote");
  const liveState = () => remote.evaluate(() => JSON.parse(localStorage.getItem("mediahub-live-state") ?? "{}"));

  // Servicio: abrir un ítem y proyectar la segunda diapositiva.
  const service = remote.getByTestId("remote-service");
  await expect(service).toBeVisible();
  await service.getByTestId("remote-row").filter({ hasText: "Santo, Santo, Santo" }).click();
  const slides = remote.getByTestId("remote-slide");
  await expect(slides.nth(1)).toBeVisible();
  await slides.nth(1).click();
  await expect(remote.getByTestId("remote-nav")).toContainText("Santo, Santo, Santo · 2/");
  await expect(slides.nth(1)).toHaveAttribute("data-live", "true");
  // Siguiente desde el celular: al terminar el ítem pasa al próximo del servicio.
  await remote.getByTestId("remote-next").click();
  await expect(remote.getByTestId("remote-nav")).toContainText("Juan 3:16-17");

  // Canciones: buscar y proyectar una que no está en el servicio.
  await remote.getByTestId("remote-tab-songs").click();
  await remote.getByPlaceholder("Buscar canción o autor").fill("santo");
  await remote.getByTestId("remote-row").first().click();
  await expect(slides.first()).toBeVisible();
  await slides.first().click();
  await expect(remote.getByTestId("remote-nav")).toContainText("1/");
  const before = await remote.getByTestId("remote-nav").textContent();
  await remote.getByTestId("remote-next").click();
  await expect(remote.getByTestId("remote-nav")).not.toHaveText(before ?? "");

  // Biblia: libro → capítulo → versículo.
  await remote.getByTestId("remote-tab-bible").click();
  await remote.getByTestId("remote-book").filter({ hasText: /^Juan$/ }).click();
  await remote.getByTestId("remote-chapter").filter({ hasText: /^3$/ }).click();
  await expect(slides.nth(3)).toBeVisible();
  await slides.nth(3).click();
  await expect.poll(async () => (await liveState()).slide?.footer ?? "").toContain("Juan 3");

  // Fondos: elegir un degradé y después quitarlo.
  await remote.getByTestId("remote-tab-backgrounds").click();
  await remote.getByTestId("remote-gradient").first().click();
  await expect.poll(async () => (await liveState()).background?.id ?? "").toMatch(/^grad:/);
  await remote.getByRole("button", { name: "Fondo" }).first().click();
  await expect.poll(async () => (await liveState()).background).toBeNull();
});

test("control remoto: funciona con la cabina en otra pantalla y avisa si no hay cabina", async ({ page, context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("mediahub-tour-done", "1");
    localStorage.setItem("mediahub-demo", "1");
  });
  // Sin cabina abierta: lo dice claramente.
  const remote = await context.newPage();
  await remote.goto("/remote");
  await expect(remote.getByText("Sin cabina")).toBeVisible();
  await expect(remote.getByTestId("remote-status")).toContainText("La cabina no responde");

  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText("Santo, Santo, Santo").first()).toBeVisible();
  await page.goto("/app/letras");
  await remote.reload();
  await expect(remote.getByText("Conectado")).toBeVisible();
  await remote.getByTestId("remote-tab-songs").click();
  await remote.getByTestId("remote-row").first().click();
  await remote.getByTestId("remote-slide").first().click();
  await expect(remote.getByTestId("remote-nav")).toContainText("· 1/");
  await remote.getByTestId("remote-next").click();
  await expect(remote.getByTestId("remote-nav")).toContainText("· 2/");
  await remote.getByRole("button", { name: "Negro" }).click();
  await expect.poll(() => remote.evaluate(() => JSON.parse(localStorage.getItem("mediahub-live-state") ?? "{}").blackout)).toBe(true);
});
