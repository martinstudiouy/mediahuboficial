# Importar versiones de la Biblia

**Dónde:** Biblia → botón "Importar versión" (también lista, renombra y borra las importadas).

## Formatos
| Formato | Detalle |
|---|---|
| Zefania XML | `XMLBIBLE/BIBLEBOOK/CHAPTER/VERS`, metadatos de `INFORMATION` |
| OSIS XML | versículos contenedores y con hitos `sID`/`eID`; notas y títulos fuera |
| USFM | suelto o varios libros en `.zip`; descarta `\f…\f*`, `\x…\x*`, atributos de `\w` |
| USX | suelto o en `.zip` (p. ej. paquetes de DBL) |
| OpenSong XML | `bible/b/c/v` |
| XML libro/capítulo/versículo (Beblia y similares) | `bible/testament/book[number]/chapter[number]/verse[number]` |
| JSON | formato propio, scrollmapper (nuevo y `resultset.row.field`) y listas planas |
| CSV/TSV | detecta separador y encabezados en es/en/pt; sin encabezado = libro, capítulo, versículo, texto |

Los libros se reconocen por número (1–66), códigos OSIS/USFM y nombres en es/en/pt (con variantes "I Samuel", "1º Juan"…). Los deuterocanónicos se omiten y se avisa. Archivos en Windows-1252 se leen igual.

Código: `src/lib/bible/importers/` (lectores) y `src/lib/bible/imported.ts` (guardado).

## Vista previa y validación
Nombre, abreviatura, idioma y licencia editables; conteo de libros y versículos; libros faltantes; aviso de abreviatura repetida; errores claros (formato desconocido, XML dañado, JSON inválido, zip ilegible, sin versículos, sin espacio). Guardar exige confirmar los derechos de uso.

## Guardado
- Se guarda como archivo de la biblioteca `media_files` con `type = 'bible'`, JSON comprimido con gzip (una Biblia completa ≈ 1,3 MB) y `meta` (abreviatura, idioma, licencia, conteos). Migración `20261211140000_imported_bibles`.
- Queda en IndexedDB (funciona sin conexión). Con la nube, se sube al bucket privado `media` del espacio y cuenta para el cupo del plan (se valida antes de guardar y en el servidor).
- Id de versión: `imp-<id del archivo>`. `loadBible` la lee de IndexedDB y, en otro equipo, la descarga.
- Aparece en Biblia (versión y comparar), en la cabina y en los ítems del servicio.

## Planes
Free: RV1909 + una versión importada (la importada va antes que KJV/BLivre en el orden del límite). Premium y Pro: sin límite.

## Pruebas
- `src/test/bible-import.test.ts` (todos los formatos, zip, Windows-1252, errores, compresión).
- `e2e/import-bible.spec.ts` (vista previa, derechos, guardar, recargar, cabina, renombrar, borrar; CSV y USFM).
- Fixtures en `e2e/fixtures/bibles/`.
- Rendimiento: KJV completa en Zefania (5 MB) se analiza en ~0,4 s.

Los archivos en UTF-16 (habituales al guardar desde programas de Windows, que muestran los .xml como "Microsoft Edge HTML Document") se decodifican solos.
