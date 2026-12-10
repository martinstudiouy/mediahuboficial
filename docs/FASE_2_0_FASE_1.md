# Mediahub 2.0 · Fase 1: cierre

Fecha: 2026-12-10 · Commit d675275 · https://mediahub-theta.vercel.app

## Qué se construyó
- **Biblioteca abajo a la izquierda** con pestañas Letras, Biblia y Medios (fotos, videos, loops y anuncios juntos). Búsqueda, filtro por tipo, vista grilla/lista, subir archivos.
- **Carpetas** de fábrica (Fondos, Anuncios, Videos, Eventos) más carpetas propias con subcarpetas (2 niveles) y color. Se sincronizan entre equipos (tabla `media_folders`). Mover por menú contextual o arrastrando a la carpeta.
- **Arrastrar al servicio** canciones, versículos, medios, loops y rotaciones. Doble clic: al aire / usar de fondo / reproducir rotación.
- **Secciones del servicio** (Bienvenida, Alabanza, etc.): no se proyectan, Siguiente las salta, se pliegan, muestran hora y duración, se mueven enteras. Opción de mostrar la sección actual en el escenario.
- **Duplicar servicio** (misma estructura, una semana después).
- **Ayuda**: recorrido guiado de 5 pasos la primera vez, atajos con "?", y un culto de ejemplo listo para probar.
- **Permisos por plan** leídos de Supabase (tabla `plans`), editables sin publicar código.

## Arreglos que salieron en las pruebas
- Dos ediciones rápidas de un anuncio (título y texto) se pisaban: ahora se guardan en una transacción.
- Al crear una rotación nueva se podía editar por un instante la anterior.
- Los submenús se salían de la pantalla cerca del borde inferior.

## Pruebas
tsc y eslint limpios · 51 unitarias · 4 e2e (3 corridas seguidas en verde) · prueba de base local con la migración de carpetas.

## Qué falta / riesgos
- El reparto Free/Premium/Pro es una propuesta inicial; hay que confirmarlo.
- Arrastrar desde la biblioteca en tablet táctil depende del soporte de drag nativo; en táctil se usa el menú "Agregar al servicio".
- Pagos (Stripe/Mercado Pago) siguen sin credenciales.

## Próximo paso
Fase 2: transiciones y animaciones (fundido, deslizar, zoom, texto palabra por palabra) para letras, versículos y anuncios.
