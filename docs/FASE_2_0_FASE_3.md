# Mediahub 2.0 · Fase 3: kit de marca

Fecha: 2026-12-10 · https://mediahub-theta.vercel.app · Ajustes → Marca

## Qué se construyó
- **Un kit por espacio** que se sincroniza entre equipos (tabla `brand_kits`), con:
  - paleta: primario, secundario, hasta 6 acentos, fondo y color de texto;
  - tipografías de títulos y de texto: 15 de Google Fonts elegidas para proyección, o una propia subida (.woff2, .woff, .ttf u .otf, hasta 2 MB);
  - logos claro, oscuro y marca de agua (de la biblioteca o subidos);
  - estilos para letras, versículos, referencias, títulos y anuncios: tipografía, tamaño, peso, mayúsculas, sombra, contorno, interlineado, posición, alineación, color y margen de seguridad;
  - transición por defecto de la salida.
- **Cambiar el kit cambia todo lo proyectado**, también lo ya creado y lo que está al aire, sin volver a mandar la diapositiva. Se guarda solo medio segundo después de cada cambio.
- Vista previa en vivo con una letra, un versículo y un anuncio de ejemplo.
- El botón **Logo** de la salida muestra el logo propio. La marca de agua es opcional.
- **Paleta desde una imagen** (el "Plan B" de Canva): exportás tu hoja de marca de Canva como PNG, Mediahub propone fondo, texto legible, primario y secundario, y vos confirmás. Es Premium.
- Las fuentes de Google quedan guardadas en el equipo para proyectar sin conexión.
- Solo administradores y editores pueden cambiar la marca.

## Pruebas
tsc y eslint limpios · 65 unitarias · 6 de punta a punta, 2 corridas seguidas en verde · prueba de base local (kit, id = espacio, tipografía en medios).

## Qué falta / riesgos
- El estilo propio por servicio o por diapositiva (que pise al kit) queda para una próxima tanda.
- El "Plan A" de Canva (una app dentro de Canva que mande el kit) necesita registrar una app en Canva.
- Una tipografía subida se ve en otro equipo recién cuando se descarga (es automático al usarla).

## Próximo paso
Fase 4: loops cinematográficos.
