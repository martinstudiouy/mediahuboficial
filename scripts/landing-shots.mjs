#!/usr/bin/env node
/**
 * Capturas de la portada en alta resolución (2880×1800, escala 2) con datos de
 * ejemplo lindos: fondo en movimiento al aire, Biblia proyectada, anuncios con
 * imagen y kit de marca completo.
 *
 * Uso:
 *   npx next build && npx next start -p 3120 &
 *   BASE=http://localhost:3120 node scripts/landing-shots.mjs
 *
 * Variables: BASE (servidor), CHROME_PATH (Chrome a usar), OUT (carpeta de
 * salida, por defecto public/landing). Guarda cada captura en WebP de alta
 * calidad; next/image genera AVIF/WebP del tamaño justo y el visor de la
 * portada abre el archivo original a tamaño completo.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const BASE = process.env.BASE ?? "http://localhost:3120";
const OUT = resolve(process.env.OUT ?? "public/landing");
const SCALE = 2;
const VIEW = { width: 1440, height: 900 };
const QUALITY = 86;
mkdirSync(OUT, { recursive: true });
const TMP = mkdtempSync(join(tmpdir(), "mh-shots-"));

// ---------- Recursos de ejemplo (generados, sin derechos de terceros) ----------
async function svgToFile(name, svg, format = "jpeg") {
  const path = join(TMP, name);
  const img = sharp(Buffer.from(svg));
  await (format === "png" ? img.png() : img.jpeg({ quality: 90 })).toFile(path);
  return path;
}

const retiro = () =>
  svgToFile(
    "Retiro.jpg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1446"/><stop offset=".45" stop-color="#6e4bff"/><stop offset=".72" stop-color="#ff7a59"/><stop offset="1" stop-color="#ffc08a"/></linearGradient>
    <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff4d6"/><stop offset=".4" stop-color="#ffd08a" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a59" stop-opacity="0"/></radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  <rect width="1920" height="1080" fill="url(#sky)"/>
  <circle cx="1220" cy="690" r="360" fill="url(#sun)"/>
  <g filter="url(#blur)" opacity=".35"><ellipse cx="420" cy="300" rx="420" ry="60" fill="#fff"/><ellipse cx="1500" cy="240" rx="380" ry="50" fill="#ffd9c7"/></g>
  <path d="M0 760 L260 600 L430 690 L700 480 L980 700 L1160 590 L1420 720 L1680 560 L1920 680 L1920 1080 L0 1080Z" fill="#3a2370" opacity=".85"/>
  <path d="M0 860 L220 760 L520 840 L820 720 L1100 830 L1380 760 L1640 850 L1920 780 L1920 1080 L0 1080Z" fill="#221548"/>
  <path d="M0 960 L340 880 L700 950 L1040 890 L1380 960 L1700 900 L1920 940 L1920 1080 L0 1080Z" fill="#120c2a"/>
  <g fill="#120c2a"><path d="M300 900 l-26 70 h52z"/><path d="M340 905 l-22 60 h44z"/><path d="M1580 905 l-30 80 h60z"/><path d="M1625 915 l-22 60 h44z"/></g>
</svg>`,
  );

const bautismos = () =>
  svgToFile(
    "Bautismos.jpg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
  <defs>
    <linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff"/><stop offset=".5" stop-color="#2f8fd8"/><stop offset="1" stop-color="#0b2b5a"/></linearGradient>
    <filter id="b"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>
  <rect width="1920" height="1080" fill="url(#w)"/>
  <g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" filter="url(#b)">
    ${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${380 + i * 80} C 480 ${330 + i * 80}, 960 ${440 + i * 80}, 1920 ${370 + i * 80}"/>`).join("")}
  </g>
  <g fill="#fff" opacity=".55">${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 197) % 1920}" cy="${200 + ((i * 131) % 760)}" r="${3 + (i % 5) * 2}"/>`).join("")}</g>
</svg>`,
  );

const logo = (color, name) =>
  svgToFile(
    name,
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360">
  <g fill="none" stroke="${color}" stroke-width="22"><path d="M180 60 L180 300 M110 130 L250 130"/><circle cx="180" cy="180" r="140" stroke-opacity=".45"/></g>
  <text x="380" y="168" font-family="Raleway, Arial, sans-serif" font-size="96" font-weight="700" fill="${color}">Comunidad</text>
  <text x="380" y="270" font-family="Raleway, Arial, sans-serif" font-size="96" font-weight="300" fill="${color}" letter-spacing="6">ESPERANZA</text>
</svg>`,
    "png",
  );

// ---------- Utilidades ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function save(page, name, clip) {
  const buf = await page.screenshot(clip ? { clip } : {});
  const path = join(OUT, `${name}.webp`);
  const info = await sharp(buf).webp({ quality: QUALITY, effort: 6 }).toFile(path);
  console.log(`✓ ${name}.webp  ${info.width}×${info.height}  ${Math.round(info.size / 1024)} KB`);
}

async function pickFile(page, trigger, file) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), trigger.click()]);
  await chooser.setFiles(file);
}

// ---------- Recorrido ----------
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE, locale: "es-AR" });
await context.addInitScript(() => {
  localStorage.setItem("mediahub-tour-done", "1");
  localStorage.setItem("mediahub-demo", "1");
  localStorage.setItem("mediahub-library-tab", "media");
});
const page = await context.newPage();
await page.goto(`${BASE}/login`);
await page.getByRole("button", { name: "Empezar en este equipo" }).click();
await page.waitForURL(/\/app$/);
await page.getByRole("button", { name: /Santo, Santo, Santo/ }).first().waitFor();

const [retiroJpg, bautismosJpg, logoLight, logoDark] = await Promise.all([retiro(), bautismos(), logo("#ffffff", "Logo claro.png"), logo("#1b1446", "Logo oscuro.png")]);

// 1. Kit de marca: paleta violeta, tipografías y logos.
await page.goto(`${BASE}/app/ajustes/marca`);
await page.getByLabel("Fondo (hex)").fill("#140f2e");
await page.getByLabel("Fondo (hex)").press("Tab");
await page.locator("#font-heading").selectOption("google:Montserrat").catch(() => {});
await page.locator("#font-body").selectOption("google:Raleway").catch(() => {});
const uploads = page.getByRole("button", { name: "Subir imagen" });
await pickFile(page, uploads.nth(0), logoLight);
await wait(600);
await pickFile(page, uploads.nth(1), logoDark);
await wait(600);
await page.getByLabel("Marca de agua").selectOption({ label: "Logo claro" });
await page.getByLabel("Número de licencia").fill("1234567").catch(() => {});
await wait(2500);
await page.evaluate(() => document.querySelectorAll("*").forEach((el) => el.scrollTop && (el.scrollTop = 0)));
await page.locator("body").click({ position: { x: 5, y: 880 } }).catch(() => {});
await wait(500);
await save(page, "marca");

// 2. Anuncios con imagen.
await page.goto(`${BASE}/app/anuncios`);
await page.getByLabel("Título").waitFor();
const strip = () => page.locator("button.w-44").filter({ hasNotText: "Agregar diapositiva" });
async function addSlide(title, body, image, layout) {
  const count = await strip().count();
  await page.getByRole("button", { name: "Agregar diapositiva" }).click();
  await strip().nth(count).waitFor();
  await strip().nth(count).click();
  await wait(400);
  await page.getByLabel("Título").fill(title);
  await wait(300);
  await page.getByLabel("Texto", { exact: true }).fill(body);
  await wait(300);
  await pickFile(page, page.getByRole("button", { name: "Agregar", exact: true }), image);
  await wait(1200);
  await page.getByRole("button", { name: layout }).click();
  await wait(400);
}
await addSlide("Retiro de jóvenes", "Sábado 18:00 · Inscripciones en recepción", retiroJpg, "Imagen y texto");
await addSlide("Bautismos", "Domingo 29 · Anotate con tu líder", bautismosJpg, "Imagen y texto");
await strip().nth(1).click();
await wait(1500);
await save(page, "anuncios");

// 3. Cabina: loop de fondo al aire y una estrofa en vivo.
const output = await context.newPage();
await output.goto(`${BASE}/present`);
const stage = await context.newPage();
await stage.goto(`${BASE}/stage`);
await page.bringToFront();
await page.goto(`${BASE}/app`);
await page.getByRole("tab", { name: "Medios" }).click();
await page.locator('[data-tour="library-media"]').getByRole("button", { name: /^Aurora/ }).dblclick();
await page.getByRole("button", { name: /Santo, Santo, Santo/ }).first().click();
await page.getByRole("button", { name: /^Verso 1 ¡Santo! ¡Santo! ¡Santo! Señor/ }).click();
await wait(2500);
await save(page, "cabina");

// 4. Transiciones: el panel de la salida abierto (recorte vertical).
await page.locator("button[aria-expanded]:has(svg.lucide-sliders-horizontal)").click();
await wait(800);
await save(page, "transiciones", { x: VIEW.width - 600, y: 50, width: 600, height: 790 });
await page.keyboard.press("Escape");

// 5. Escenario (va dentro de un monitor en la portada).
await stage.bringToFront();
await wait(1200);
await save(stage, "escenario");

// 6. Control remoto en un celular.
const remote = await context.newPage();
await remote.setViewportSize({ width: 390, height: 844 });
await remote.goto(`${BASE}/remote`);
await wait(1500);
await save(remote, "remoto");
await remote.close();

// 7. Biblia: el pasaje del servicio al aire sobre el mismo fondo, con la pestaña Biblia abierta.
await page.bringToFront();
await page.getByRole("tab", { name: "Biblia" }).click();
await page.getByPlaceholder(/Jn 3:16/).fill("Juan 3:16-17");
await page.getByRole("button", { name: /Juan 3:16-17/ }).first().click();
await wait(800);
await page.locator('[data-tour="slides"] button', { hasText: "Porque de tal manera" }).first().click();
await wait(2500);
await save(page, "biblia");

// 8. Letras: editor con el panel de estilo.
await page.goto(`${BASE}/app/letras`);
await page.getByText("Santo, Santo, Santo").first().click();
await wait(1500);
await save(page, "letras");

// 9. Loops cinematográficos.
await page.goto(`${BASE}/app/medios`);
await page.getByTestId("cine-gallery").locator('[data-preset="glory"]').click();
// En modo local (Free) el editor muestra el aviso de Premium; la captura muestra la función como la ve un plan Premium.
await page.getByTestId("cine-locked").evaluate((el) => el.remove()).catch(() => {});
await wait(3500);
await save(page, "loops");

await browser.close();
writeFileSync(join(OUT, ".shots.json"), JSON.stringify({ base: BASE, scale: SCALE, date: new Date().toISOString() }, null, 2));
