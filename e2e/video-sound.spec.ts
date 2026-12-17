import { join } from "node:path";
import { expect, test } from "@playwright/test";

test("los videos suenan solo en la salida, con silenciar y volumen desde la cabina", async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem("mediahub-tour-done", "1"));
  await page.goto("/login");
  await page.getByRole("button", { name: "Empezar en este equipo" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Subir un video corto con audio desde la biblioteca de la cabina.
  await page.getByRole("tab", { name: "Medios" }).click();
  await page.locator('input[type="file"][accept="image/*,video/*"]').first().setInputFiles(join(__dirname, "fixtures/media/tono.webm"));
  const item = page.getByText("tono", { exact: false }).first();
  await expect(item).toBeVisible();
  await item.dblclick();

  // La vista previa del operador queda en silencio.
  const output = page.locator('[data-tour="output"]');
  await expect(output.locator("video").first()).toHaveAttribute("data-video-sound", "off");

  // La salida reproduce con sonido (si el navegador lo bloquea, un toque lo habilita).
  const present = await context.newPage();
  await present.goto("/present");
  const video = present.locator("video").first();
  await expect(video).toHaveAttribute("data-video-sound", "on");
  await present.mouse.click(10, 10);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);

  // Volumen y silencio desde la cabina.
  await page.getByLabel("Volumen").fill("0.5");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.volume)).toBeCloseTo(0.5, 2);
  await page.getByTestId("video-sound").click();
  await expect(video).toHaveAttribute("data-video-sound", "off");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
  await page.getByTestId("video-sound").click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);

  // Reproducir una sola vez.
  await expect(video).toHaveAttribute("data-video-loop", "on");
  await page.getByTestId("video-loop").click();
  await expect(video).toHaveAttribute("data-video-loop", "off");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.loop)).toBe(false);
  await page.getByTestId("video-loop").click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.loop)).toBe(true);

  // Línea de tiempo en la cabina: muestra por dónde va, salta y vuelve a empezar.
  const timeline = page.getByTestId("video-timeline");
  await expect(timeline).toBeVisible();
  // Indicador de sonido: confirma desde la cabina que la salida suena.
  const status = page.getByTestId("sound-status");
  await expect(status).toHaveAttribute("data-sound", "on");
  await expect(status).toContainText("Sonando");
  await page.getByTestId("video-sound").click();
  await expect(status).toHaveAttribute("data-sound", "muted");
  await page.getByTestId("video-sound").click();
  await expect(status).toHaveAttribute("data-sound", "on");
  await page.getByTestId("video-loop").click();
  await page.getByTestId("video-restart").click();
  await expect(timeline).toContainText("Terminó", { timeout: 6000 });
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.ended)).toBe(true);
  await page.getByTestId("video-restart").click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.ended && !v.paused)).toBe(true);
  await page.getByTestId("video-seek").fill("1.5");
  await page.getByTestId("video-seek").blur();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(1.4);

  // Al cerrar la salida, la línea de tiempo desaparece.
  await present.close();
  await expect(timeline).toBeHidden({ timeout: 5000 });
});
