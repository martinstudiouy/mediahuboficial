# Buscador de letras y licencia CCLI (bloque 6)

- Letras → botón del globo, **Buscar letras**.
- **Base abierta:** LRCLIB (lrclib.net), una base pública y gratuita sin clave. La consulta pasa por `/api/lyrics/search` en el servidor: el navegador no habla con terceros, hay un límite de 20 búsquedas por minuto por IP y se devuelven como mucho 10 resultados. No hay descarga masiva.
- **SongSelect (CCLI) y la web:** se abren en una ventana al costado. SongSelect no tiene una API pública para terceros y no se deja incrustar. Se usa con la cuenta de la iglesia: copiar la letra, o descargar el .txt/.usr y arrastrarlo al importador.
- **"Pegar lo que copié":** lee el portapapeles. Si el texto viene de SongSelect ("CCLI Song # …"), trae título, autor y número CCLI.
- **"Agregar a la biblioteca":** abre el importador con título, autor y letra precargados. Si se marcó solo una parte del texto, pasa solo esa parte. El CCLI de la canción se completa ahí.
- **Licencia CCLI:** se carga en Ajustes → Kit de marca. Se guarda en `brand_kits.church` (migración brand_kit_church) y se sincroniza entre equipos. Se muestra en la última diapositiva de cada canción ("CCLI <canción> · Licencia CCLI <n>") y se puede apagar. La licencia es responsabilidad de la iglesia.
- Pruebas: `e2e/lyrics-finder.spec.ts` (simula la respuesta del servidor) y `src/test/ccli.test.ts`.
