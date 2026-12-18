import { expect, test } from "@playwright/test";
import { seedLive as seed } from "./fixtures/live";

// Cámara falsa de Chrome: un patrón de prueba, sin pedir permiso.
test.use({
  permissions: ["camera"],
  launchOptions: {
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

test("la salida usa la cámara del equipo como fondo", async ({ context, page }) => {
  await seed(context);
  await page.goto("/present");
  await page.mouse.move(400, 300);
  await page.getByTestId("output-settings").click();
  await page.getByTestId("overlay-bg-camera").click();
  await page.getByTestId("overlay-lyrics-lower").click();
  await expect(page.locator("[data-overlay]")).toHaveAttribute("data-overlay", "camera");
  const cam = page.locator("[data-camera] video");
  await expect.poll(() => cam.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await expect(page.getByTestId("overlay-camera")).toBeVisible();
  await expect(page.getByText("Cuán grande es Él")).toBeVisible();
});
