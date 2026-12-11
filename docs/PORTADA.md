# Portada pública (bloque 1)

- `src/app/page.tsx` es un componente de servidor: todo el texto sale en el HTML (SEO) y solo se hidratan tres islas de cliente en `src/components/landing/`:
  - `hero-cabin.tsx`: vista previa animada de la cabina. Es una maqueta liviana (no usa `SlideRenderer` ni Dexie) para que la portada cargue rápido.
  - `google-cta.tsx`: "Empezar gratis con Google". En modo nube abre Google directo; en modo local lleva a `/login`; con sesión dice "Abrir Mediahub".
  - `pricing.tsx`: precios con selector mensual/anual (Free 0, Premium 8/80, Pro 20/200, igual que `src/lib/plans.ts`).
- Capturas reales en `public/landing/*.webp` (tomadas de la app en modo local a 1440×900 ×1,5). Para rehacerlas: `next start`, entrar con "Empezar en este equipo" y capturar cada pantalla.
- Imagen para redes: `public/og.png` (1200×630).
- SEO: metadatos y Open Graph en la página, `metadataBase` en el layout (`NEXT_PUBLIC_SITE_URL`, por defecto mediahub-theta.vercel.app), `robots.ts`, `sitemap.ts` y JSON-LD (SoftwareApplication + FAQPage).
- Tipografías de marca movidas a `public/fonts/brand/` y precargadas en el layout; el Service Worker (v13) las guarda en la instalación.
- Animaciones: entrada del héroe y aparición al hacer scroll con CSS (`animation-timeline: view()`), sin JavaScript; se apagan con "reducir movimiento".
- Testimonios: son de ejemplo y están marcados como tales; reemplazarlos por reales.
- Lighthouse (local, `next start`): escritorio 99/100/100/100; celular 82–83 de rendimiento con simulación (LCP medido real ≈ 0,26 s con CPU ×4), 100 en accesibilidad, buenas prácticas y SEO.
- Prueba: `e2e/landing.spec.ts`.
