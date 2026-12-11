# Portada pública (bloque 1)

- `src/app/page.tsx` es un componente de servidor: todo el texto sale en el HTML (SEO) y solo se hidratan tres islas de cliente en `src/components/landing/`:
  - `hero-cabin.tsx`: vista previa animada de la cabina. Es una maqueta liviana (no usa `SlideRenderer` ni Dexie) para que la portada cargue rápido.
  - `google-cta.tsx`: "Empezar gratis con Google". En modo nube abre Google directo; en modo local lleva a `/login`; con sesión dice "Abrir Mediahub".
  - `pricing.tsx`: precios con selector mensual/anual (Free 0, Premium 8/80, Pro 20/200, igual que `src/lib/plans.ts`).
- Capturas reales en `public/landing/*.webp` a 2880×1800 (1440×900 a escala 2; transiciones 1200×1580 y remoto 780×1688). Se rehacen con `scripts/landing-shots.mjs`:
  `npx next build && npx next start -p 3120 & BASE=http://localhost:3120 node scripts/landing-shots.mjs`.
  El script arma datos de ejemplo (kit de marca "Comunidad Esperanza" con logos, fondo violeta, Montserrat/Raleway; anuncios "Retiro de jóvenes" y "Bautismos" con imágenes generadas; loop Aurora al aire; Juan 3:16-17 proyectado) y guarda WebP calidad 86. `next/image` sirve AVIF (o WebP) del ancho justo (`images.formats` en next.config.ts); el archivo original queda para el visor a tamaño completo.
  En la captura de loops se quita el aviso de Premium del modo local, porque muestra la función como la ve un plan Premium.
- Escenario dentro de un monitor y control remoto dentro de un celular, dibujados con CSS en `ModuleRow` (layouts `monitor` y `phone`).
- Imagen para redes: `public/og.png` (1200×630).
- SEO: metadatos y Open Graph en la página, `metadataBase` en el layout (`NEXT_PUBLIC_SITE_URL`, por defecto mediahub-theta.vercel.app), `robots.ts`, `sitemap.ts` y JSON-LD (SoftwareApplication + FAQPage).
- Tipografías de marca movidas a `public/fonts/brand/` y precargadas en el layout; el Service Worker (v13) las guarda en la instalación.
- Animaciones: entrada del héroe y aparición al hacer scroll con CSS (`animation-timeline: view()`), sin JavaScript; se apagan con "reducir movimiento".
- Testimonios: son de ejemplo y están marcados como tales; reemplazarlos por reales.
- Lighthouse (local, `next start`): escritorio 99/100/100/100; celular 82–83 de rendimiento con simulación (LCP medido real ≈ 0,26 s con CPU ×4), 100 en accesibilidad, buenas prácticas y SEO.
- Prueba: `e2e/landing.spec.ts`.

## Animaciones (bloque A, 2026-12-11)

- **Hero**: el título entra palabra por palabra (`.word-in`), un brillo sigue al mouse (`HeroSpotlight`, solo con puntero fino) y la cabina arranca inclinada en 3D y se endereza al bajar (`.hero-tilt`, `animation-timeline: scroll(root)`; en navegadores sin esa función queda derecha).
- **Botones principales**: efecto magnético (`Magnetic`) y un destello cada pocos segundos (`.cta-shine`).
- **Capturas**: aparecen con fundido y zoom (`.reveal-media`), textos escalonados (`.stagger`), zoom al pasar el mouse y visor a pantalla completa (`CaptureGallery`, `<dialog>` con flechas, Esc, clic afuera; devuelve el foco). El original grande solo se pide al abrir el visor.
- **Marquesina** de lugares y formatos (dos filas en sentidos opuestos, se pausa al pasar el mouse).
- **En números**: contadores animados (`CountUp`, se renderizan con el valor final en el servidor).
- **Precios**: los números ruedan al cambiar mensual/anual (`RollingNumber`; el valor real queda en un `span` para lectores de pantalla).
- **Secciones**: línea que crece y degradé entre secciones (`.section-line`, `.section-tint`); `content-visibility: auto` en lo que queda bajo el pliegue.
- **Reducir movimiento**: todo lo anterior se apaga con `prefers-reduced-motion` (la marquesina pasa a lista fija). Hay prueba e2e.

## Rendimiento

- La app (`/app`, `/login`, `/present`, `/stage`, `/remote`…) vive en el grupo de rutas `src/app/(app)`, que es el único que carga `Providers` (Supabase, Dexie, auth). La portada ya no baja ese código: JS de 357 KB a 204 KB (gzip). El Service Worker se registra con `src/components/sw-register.tsx`.
- Fuentes de marca partidas con `unicode-range`: un archivo núcleo (latín básico + Latin-1 + puntuación, ~16–19 KB) y uno `-ext` con el resto, que solo se baja si aparece algún carácter fuera del núcleo. El SW guarda ambos.
- Lighthouse 12 local (`next start`): escritorio 100/100/100/100; celular 91–95 en rendimiento y 100 en el resto.
