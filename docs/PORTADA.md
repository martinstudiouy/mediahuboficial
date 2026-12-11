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
