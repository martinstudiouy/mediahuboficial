# Editor avanzado de letras (bloque 3)

- Estilos en capas: kit de marca → canción (`songs.style`) → sección (`sections[].style`) → diapositiva (`sections[].slide_styles["<n>"]`, n = posición dentro de la sección). Gana la más específica. Código: `src/lib/songs/style.ts`.
- Propiedades: tipografía, tamaño, negrita, cursiva, subrayado, mayúsculas, interlineado, espaciado, alineación, color, contorno (grosor y color), sombra, fondo del texto (color + opacidad), posición (arriba/centro/abajo) y corrimiento X/Y.
- Google Fonts: catálogo completo (1.908 familias) en `public/fonts/google-fonts.json`, generado desde el paquete npm `google-font-metadata` (api-response.json). Búsqueda sin acentos, categorías, favoritas y recientes (localStorage). La vista previa baja solo las letras del nombre (`&text=`); la familia completa se baja al elegirla. El service worker guarda fonts.googleapis.com y fonts.gstatic.com, así lo usado funciona sin conexión.
- Dividir: corta la diapositiva elegida a la mitad (inserta línea en blanco). Unir: quita el corte con la siguiente; si no había corte manual, sube `lines_per_slide` de esa sección.
- Edición directa: botón "Editar texto" o doble clic sobre la vista previa (Ctrl+Enter guarda, Esc cancela).
- Deshacer/rehacer: botones y Ctrl+Z / Ctrl+Shift+Z (agrupa cambios seguidos de 700 ms).
- Desde la cabina: clic derecho en una diapositiva de canción → "Editar letra y estilo".
- Nota: los estilos por diapositiva se guardan por posición; si dividís o unís, pueden pasar a otra diapositiva de la sección.
- Prueba: `e2e/lyrics-editor.spec.ts`, unitarias en `src/test/lyric-style.test.ts`.
