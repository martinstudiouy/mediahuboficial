# Importadores de canciones (bloque 5)

Letras → Importar canciones → **Desde archivo**. Se pueden elegir o arrastrar muchos archivos juntos.
Cada canción encontrada aparece en una vista previa con su formato, sus secciones, el autor, el CCLI y las advertencias.
Los archivos que fallan van a una lista de errores, y el lote sigue igual. El informe se descarga como .txt.
Código: `src/lib/songs/importers/` (detección en `index.ts`).

| Programa / formato | Archivos | Qué se importa | Estado |
|---|---|---|---|
| ProPresenter 7 | `.pro` (protobuf), `.proBundle`, `.proplaylist` (zip) | Grupos → secciones, arreglos, CCLI (autor, título, número), primera tipografía, negrita y color del RTF | Lector propio sin el esquema oficial, con los números de campo de la comunidad (ProPresenter7-Proto). Si la estructura no coincide, rescata todos los textos en una sección y avisa. **Probado solo con archivos sintéticos: falta validarlo con archivos reales.** |
| ProPresenter 6 | `.pro6` (XML), `.pro6plx` (zip) | Grupos, textos (PlainText o RTF), CCLI | Formato documentado. |
| FreeShow | `.show`, `.project` (JSON) | Grupos y diapositivas hijas, orden del primer diseño, metadatos, CCLI, tipografía, negrita y cursiva | Formato JSON abierto. |
| Holyrics | JSON (canción o lista), exportación de texto ("Título:/Artista:"), backup `.zip` con esos archivos | Párrafos con descripción, orden, tono, BPM, CCLI | La base nativa `.db` de Holyrics no se lee: exportar a JSON o texto. |
| EasyWorship 6.1 / 7 | `Songs.db` + `SongWords.db` (elegir los dos juntos), `.ewsx` | Título, autor, CCLI, letra (RTF → texto, con detección de secciones), estilo del RTF | SQLite con sql.js, que se descarga solo al importar. Las columnas se buscan por nombre. Los `.ews` de EasyWorship 2009 no son compatibles. |
| OpenLyrics | `.xml` | Estrofas, orden, autores, tono, BPM, CCLI, temas | Estándar abierto. |
| OpenSong | `.xml` sin namespace | `[V1]`, `[C]`…, orden de `presentation`; se descartan los acordes (`.`) y los comentarios (`;`) | Formato abierto. |
| ChordPro | `.cho`, `.chordpro`, `.chopro`, `.crd`, `.pro` de texto | `{title}`, `{artist}`, `{key}`, `{ccli}`, entornos de verso, coro y puente; se quitan los acordes `[G]` | Estándar abierto. |
| CCLI SongSelect | `.usr`, `.txt` | Secciones, autores, CCLI, tono, temas | Como antes. |
| RW Projetor / RW Presenter | Exportación de texto ("Música:/Intérprete:") | Título, intérprete y estrofas | La base nativa de RW no se puede leer: exportar como texto. |
| Texto | `.txt`, `.rtf`, texto pegado | Encabezados (Verso, Coro, Puente…), coros repetidos | Como antes; el texto pegado también detecta ChordPro y SongSelect. |

Archivos de muestra: `e2e/fixtures/import/` (se regeneran con `node scripts/make-import-fixtures.mjs`).
Pruebas: `src/test/importers.test.ts` (formatos) y `e2e/importers.spec.ts` (lote, vista previa, errores, informe e importación).
