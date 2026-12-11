/* Mediahub · Service Worker
 * - Páginas: red primero con respaldo en caché (el culto sigue aunque se corte internet).
 * - Estáticos de Next (/_next/static), íconos y fuentes: caché primero (son inmutables).
 * - Biblias (/bibles/*.json): caché primero con actualización en segundo plano.
 * - Supabase y /api: nunca se cachean aquí (los datos viven en IndexedDB).
 */
const VERSION = "mediahub-v14";
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const DATA = `${VERSION}-data`;
/** Tipografías de Google Fonts del kit de marca: no dependen de la versión, sobreviven a las actualizaciones. */
const FONTS = "mediahub-fonts";
const SHELL = ["/", "/app", "/app/letras", "/app/biblia", "/app/servicios", "/app/ajustes", "/app/medios", "/app/anuncios", "/present", "/stage", "/remote", "/login", "/offline", "/manifest.webmanifest", "/fonts/google-fonts.json", "/fonts/brand/open-sauce-one-latin-400-normal.woff2", "/fonts/brand/open-sauce-one-latin-500-normal.woff2", "/fonts/brand/open-sauce-one-latin-700-normal.woff2", "/fonts/brand/open-sauce-one-latin-800-normal.woff2", "/fonts/brand/raleway-latin-400-normal.woff2", "/fonts/brand/raleway-latin-500-normal.woff2", "/fonts/brand/raleway-latin-700-normal.woff2", "/fonts/brand/open-sauce-one-latin-400-normal-ext.woff2", "/fonts/brand/open-sauce-one-latin-500-normal-ext.woff2", "/fonts/brand/open-sauce-one-latin-700-normal-ext.woff2", "/fonts/brand/open-sauce-one-latin-800-normal-ext.woff2", "/fonts/brand/raleway-latin-400-normal-ext.woff2", "/fonts/brand/raleway-latin-500-normal-ext.woff2", "/fonts/brand/raleway-latin-700-normal-ext.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION) && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(stripQuery(request), response.clone());
    return response;
  } catch {
    const cached = (await cache.match(stripQuery(request))) || (await cache.match("/app"));
    return cached || (await cache.match("/offline")) || Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

function stripQuery(request) {
  const url = new URL(request.url);
  url.search = "";
  return url.toString();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Kit de marca: la hoja de Google Fonts se revalida; los archivos de fuente no cambian nunca.
  if (url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(request, FONTS));
    return;
  }
  if (url.hostname === "fonts.googleapis.com") {
    event.respondWith(staleWhileRevalidate(request, FONTS));
    return;
  }
  if (url.origin !== self.location.origin) return; // Supabase, etc.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/brand/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }
  if (url.pathname.startsWith("/bibles/")) {
    event.respondWith(staleWhileRevalidate(request, DATA));
    return;
  }
  // RSC y otros recursos del mismo origen: red con respaldo en caché.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && url.searchParams.has("_rsc") === false) {
          const copy = response.clone();
          caches.open(PAGES).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((r) => r || Response.error())),
  );
});
