/**
 * Herramientas del asistente. El servidor se las describe al modelo y el navegador las ejecuta
 * (los datos viven en el equipo, para que la app funcione sin conexión). El mismo esquema se usa
 * para describirlas y para validar lo que manda el modelo antes de tocar nada.
 */
import { z } from "zod";
import { PAGE_IDS, TARGET_IDS } from "./places";

const sectionType = z.enum(["verse", "prechorus", "chorus", "bridge", "intro", "interlude", "outro", "tag", "other"]);

const place = {
  section: z.string().max(80).optional().describe("Título de la sección del servicio donde va (por ejemplo Alabanza). Sin esto va al final."),
};

export const TOOL_SCHEMAS = {
  search_lyrics: {
    description:
      "Busca la letra de una canción en internet (base abierta de letras). Devuelve hasta 8 fuentes y la letra de la primera con las líneas numeradas. Usala cuando pidan una canción que no está en la biblioteca. Probá con título y artista; si no aparece, con otra forma del título o una frase de la letra.",
    schema: z.object({ query: z.string().min(2).max(120) }),
  },
  read_lyrics: {
    description: "Devuelve con líneas numeradas la letra de otra de las fuentes que encontró search_lyrics.",
    schema: z.object({ source_id: z.string().max(80) }),
  },
  search_library: {
    description: "Busca canciones en la biblioteca de la iglesia por título, autor, etiqueta o letra. Con query vacío lista las primeras. Usala antes de buscar una canción en internet.",
    schema: z.object({ query: z.string().max(120) }),
  },
  read_song: {
    description:
      "Lee una canción de la biblioteca: secciones, diapositivas actuales, arreglo y líneas numeradas. Devuelve un source_id para reacomodarla con save_song.",
    schema: z.object({ song_id: z.string().max(80) }),
  },
  save_song: {
    description:
      "Guarda una canción ya dividida para la pantalla: crea una nueva o, con song_id, reemplaza la estructura de una existente. No escribas la letra: cada renglón es una referencia a las líneas numeradas de la fuente. Formas válidas: \"5\" (línea entera), \"5:1-4\" (palabras 1 a 4 de la línea 5) y \"5+6\" (dos líneas en un renglón). Cada sección repetida se define una sola vez y se repite en order. La respuesta avisa si quedaron líneas sin usar o renglones largos: corregilo volviendo a llamar con song_id.",
    schema: z.object({
      source_id: z.string().max(80),
      song_id: z.string().max(80).optional().describe("Solo para modificar una canción que ya existe."),
      title: z.string().min(1).max(160),
      author: z.string().max(160).optional(),
      key: z.string().max(8).optional().describe("Tono, solo si lo dijo la persona."),
      tags: z.array(z.string().max(40)).max(8).optional(),
      sections: z
        .array(
          z.object({
            id: z.string().max(80).describe("Un id corto (v1, c, p). Al modificar, el id que devolvió read_song conserva el estilo de esa sección."),
            type: sectionType,
            label: z.string().max(40).optional().describe("Solo si no alcanza con el nombre automático (Verso 1, Coro…)."),
            slides: z.array(z.array(z.string().max(40)).min(1).max(6)).min(1).max(40).describe("Diapositivas de la sección; cada una es su lista de renglones."),
          }),
        )
        .min(1)
        .max(40),
      order: z.array(z.string().max(80)).max(80).describe("Orden en que se canta, con los ids de las secciones; se pueden repetir."),
      fixes: z
        .array(z.object({ line: z.number().int().min(1), from: z.string().min(1).max(40), to: z.string().max(40) }))
        .max(30)
        .optional()
        .describe("Correcciones de ortografía o tipeo evidentes, palabra por palabra. Nunca para cambiar la letra."),
      allow_duplicate: z.boolean().optional().describe("true solo si la persona quiere otra copia de una canción con el mismo título."),
    }),
  },
  add_song_to_service: {
    description: "Agrega una canción de la biblioteca al servicio abierto.",
    schema: z.object({ song_id: z.string().max(80), ...place }),
  },
  bible_lookup: {
    description: "Lee un pasaje de la Biblia instalada, versículo por versículo. Sin version usa la que tiene elegida la persona.",
    schema: z.object({ reference: z.string().min(2).max(80).describe("Por ejemplo Juan 3:16-18."), version: z.string().max(80).optional() }),
  },
  bible_search: {
    description: "Busca versículos que contengan todas las palabras dadas, en la Biblia instalada. Usá pocas palabras clave que estén en el texto.",
    schema: z.object({ query: z.string().min(2).max(120), version: z.string().max(80).optional() }),
  },
  add_scripture: {
    description:
      "Agrega un pasaje al servicio, cortado por frases para la pantalla. El texto sale de la Biblia instalada: vos solo indicás dónde empieza cada diapositiva y cada renglón, copiando las primeras 2 a 5 palabras tal como están en bible_lookup. El primer tramo no hace falta indicarlo. Con item_id cambia los cortes de un pasaje que ya está en el servicio.",
    schema: z.object({
      reference: z.string().min(2).max(80),
      version: z.string().max(80).optional(),
      item_id: z.string().max(80).optional(),
      breaks: z
        .array(
          z.object({
            verse: z.string().max(10).describe('"16", o "3:16" si el pasaje cruza capítulos.'),
            starts_with: z.string().max(80).optional().describe("Primeras palabras del tramo. Vacío: principio del versículo."),
            kind: z.enum(["slide", "line"]).describe("slide: diapositiva nueva. line: renglón nuevo en la misma diapositiva."),
          }),
        )
        .max(120)
        .optional(),
      ...place,
    }),
  },
  read_service: {
    description: "Lee el servicio abierto (secciones e ítems con sus ids, en orden) y la lista de los demás servicios.",
    schema: z.object({}),
  },
  create_service: {
    description: "Crea un servicio nuevo y lo deja abierto. Solo si la persona pide uno nuevo.",
    schema: z.object({
      title: z.string().min(1).max(120),
      starts_at: z.string().max(40).optional().describe("Fecha y hora local, AAAA-MM-DDTHH:mm."),
      sections: z.array(z.string().min(1).max(80)).max(20).optional().describe("Títulos de las secciones, en orden."),
    }),
  },
  add_service_item: {
    description: "Agrega al servicio una sección (header, no se proyecta), un título (title) o un texto para proyectar (note).",
    schema: z.object({ kind: z.enum(["header", "title", "note"]), text: z.string().min(1).max(600), subtitle: z.string().max(200).optional(), ...place }),
  },
  move_service_item: {
    description: "Mueve un ítem del servicio después de otro. Sin after_id va al principio.",
    schema: z.object({ item_id: z.string().max(80), after_id: z.string().max(80).optional() }),
  },
  remove_service_item: {
    description: "Quita un ítem del servicio (no borra la canción de la biblioteca). Solo si la persona lo pide.",
    schema: z.object({ item_id: z.string().max(80) }),
  },
  open_page: {
    description: "Lleva a la persona a una página de la app. Con song_id abre esa canción en Letras.",
    schema: z.object({ page: z.enum(PAGE_IDS), song_id: z.string().max(80).optional() }),
  },
  show_me: {
    description: "Señala en la pantalla un botón o panel, con un texto corto. Usala para enseñar dónde está algo; va a la página que corresponda.",
    schema: z.object({ target: z.enum(TARGET_IDS), note: z.string().min(1).max(160) }),
  },
  check_status: {
    description:
      "Revisa el estado real de la app en este equipo: conexión, guardado, plan y límites, rol, qué hay al aire (negro, logo, texto oculto), navegador, almacenamiento y preferencias. Usala primero cuando algo no funciona.",
    schema: z.object({}),
  },
  set_lines_per_slide: {
    description: "Cambia cuántas líneas entran por diapositiva cuando la canción no tiene cortes propios. Afecta a todas esas canciones en este equipo.",
    schema: z.object({ lines: z.number().int().min(1).max(6) }),
  },
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;
export type ToolInput<N extends ToolName> = z.infer<(typeof TOOL_SCHEMAS)[N]["schema"]>;

export function isToolName(name: string): name is ToolName {
  return Object.hasOwn(TOOL_SCHEMAS, name);
}

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: { type: "object"; [k: string]: unknown };
}

/** Definiciones para la API, siempre en el mismo orden (el orden cuenta para la caché). */
export function toolDefinitions(): ToolDefinition[] {
  return (Object.keys(TOOL_SCHEMAS) as ToolName[]).map((name) => {
    const schema = z.toJSONSchema(TOOL_SCHEMAS[name].schema) as Record<string, unknown>;
    delete schema.$schema;
    return { name, description: TOOL_SCHEMAS[name].description, input_schema: { ...schema, type: "object" } };
  });
}
