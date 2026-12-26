"use client";

/** Ejecuta en este equipo lo que pide el asistente. Todo cambio devuelve una tarjeta que se puede deshacer. */
import { getPassage, loadBible, searchText } from "@/lib/bible/data";
import { splitPassageAt } from "@/lib/bible/breaks";
import { formatReference, parseReference, tidyReference } from "@/lib/bible/reference";
import { usableVersions, versionInfo, type BibleVersionInfo } from "@/lib/bible/versions";
import { getDB, setMeta } from "@/lib/db/database";
import type { WorkspacePrefs } from "@/lib/db/hooks";
import { insertRecord, mutateRecord, newService, newSong, patchRecord, softDelete } from "@/lib/db/repo";
import type { Service, ServiceItem, Song } from "@/lib/db/types";
import type { Locale, MessageKey } from "@/lib/i18n";
import type { LiveState } from "@/lib/live/types";
import { canAdd, PLANS, type PlanId } from "@/lib/plans";
import { scriptureToSlides } from "@/lib/services/slides";
import { HEADER_COLORS } from "@/lib/songs/colors";
import { songSlides } from "@/lib/songs/slides";
import { getSyncSnapshot } from "@/lib/sync/status";
import { normalize, uid } from "@/lib/utils";
import { SONG_REPLACED, type SongReplaced } from "./events";
import { buildSong, LyricsError, numberedText, sourceLines } from "./lyrics";
import { PassageError, resolveBreaks } from "./passage";
import type { PageId, TargetId } from "./places";
import { isToolName, TOOL_SCHEMAS, type ToolInput, type ToolName } from "./tools";
import type { ToolOutcome } from "./agent";

export interface ActionCard {
  id: string;
  icon: "song" | "bible" | "service" | "settings";
  title: string;
  detail: string;
  /** Primeras diapositivas, para ver cómo quedó. */
  preview?: string[][];
  /** Lleva al resultado. */
  open?: { page: PageId; songId?: string };
  undo?: () => Promise<void>;
}

export interface LyricSource {
  text: string;
  title?: string;
  author?: string;
  songId?: string;
}

export interface ExecutorContext {
  workspaceId: string;
  plan: PlanId;
  role: string;
  mode: "cloud" | "local";
  canEdit: boolean;
  canOperate: boolean;
  locale: Locale;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  prefs: WorkspacePrefs;
  setPrefs: (patch: Partial<WorkspacePrefs>) => void;
  importedBibles: BibleVersionInfo[];
  live: LiveState;
  addItem: (item: ServiceItem, defaultTitle: string, index?: number) => Promise<Service>;
  setCurrentService: (id: string) => void;
  openPage: (page: PageId, songId?: string) => void;
  showMe: (target: TargetId, note: string) => Promise<boolean>;
  onCard: (card: ActionCard) => void;
  /** Letras a mano en esta conversación, por source_id. */
  sources: Map<string, LyricSource>;
}

/** Error que el modelo puede leer y corregir. */
class ToolError extends Error {}

async function notifySong(id: string) {
  const song = await getDB().songs.get(id);
  if (song) window.dispatchEvent(new CustomEvent<SongReplaced>(SONG_REPLACED, { detail: { id, rev: song._rev } }));
}

const PREVIEW = 6;
const json = (v: unknown) => JSON.stringify(v);

function needEdit(c: ExecutorContext) {
  if (!c.canEdit) throw new ToolError(`Su rol (${c.role}) no permite editar canciones. Lo puede hacer alguien con rol Editor o Admin.`);
}
function needOperate(c: ExecutorContext) {
  if (!c.canOperate) throw new ToolError(`Su rol (${c.role}) no permite cambiar el servicio. Lo puede hacer alguien con rol Operador, Editor o Admin.`);
}

async function librarySongs(c: ExecutorContext): Promise<Song[]> {
  const rows = await getDB().songs.where("workspace_id").equals(c.workspaceId).toArray();
  return rows.filter((s) => !s.deleted_at).sort((a, b) => a.title.localeCompare(b.title));
}

async function getSong(c: ExecutorContext, id: string): Promise<Song> {
  const song = await getDB().songs.get(id);
  if (!song || song.deleted_at || song.workspace_id !== c.workspaceId) throw new ToolError(`No hay ninguna canción con id ${id}. Usá search_library.`);
  return song;
}

async function currentService(c: ExecutorContext): Promise<Service | null> {
  const id = (await getDB().meta.get(`current-service:${c.workspaceId}`))?.value as string | undefined;
  const s = id ? await getDB().services.get(id) : undefined;
  return s && !s.deleted_at && s.workspace_id === c.workspaceId ? s : null;
}

function itemName(item: ServiceItem, songs: Map<string, Song>): string {
  if (item.kind === "song") return songs.get(item.song_id)?.title ?? "(canción borrada)";
  if (item.kind === "scripture") return item.reference;
  if (item.kind === "note") return item.text.slice(0, 80);
  return "title" in item ? item.title : item.name;
}

/** Dónde insertar: al final de la sección pedida o del servicio. */
async function placeIndex(c: ExecutorContext, section?: string): Promise<number | undefined> {
  if (!section) return undefined;
  const service = await currentService(c);
  const items = service?.items ?? [];
  const want = normalize(section);
  const at = items.findIndex((i) => i.kind === "header" && normalize(i.title).includes(want));
  if (at < 0) {
    const names = items.flatMap((i) => (i.kind === "header" ? [i.title] : []));
    throw new ToolError(`El servicio no tiene la sección "${section}". Secciones: ${names.join(", ") || "ninguna"}. Podés crearla con add_service_item o agregarlo sin sección.`);
  }
  let end = at + 1;
  while (end < items.length && items[end].kind !== "header") end++;
  return end;
}

async function insertItem(c: ExecutorContext, item: ServiceItem, section?: string): Promise<{ service: Service; undo: () => Promise<void> }> {
  needOperate(c);
  const service = await c.addItem(item, c.t("services.defaultTitle"), await placeIndex(c, section));
  return {
    service,
    undo: () => mutateRecord<Service>("services", service.id, (s) => ({ items: s.items.filter((i) => i.id !== item.id) })),
  };
}

function resolveVersion(c: ExecutorContext, wanted?: string): string {
  const usable = usableVersions(c.importedBibles, PLANS[c.plan].maxBibleVersions);
  if (!wanted) return usable.some((v) => v.id === c.prefs.bibleVersion) ? c.prefs.bibleVersion : usable[0].id;
  const n = normalize(wanted);
  const hit = usable.find((v) => v.id === wanted || normalize(v.abbreviation) === n || normalize(v.name) === n);
  if (!hit) throw new ToolError(`La versión "${wanted}" no está disponible. Disponibles: ${usable.map((v) => `${v.id} (${v.name})`).join(", ")}.`);
  return hit.id;
}

async function passage(c: ExecutorContext, reference: string, version?: string) {
  const versionId = resolveVersion(c, version);
  const ref = parseReference(reference, c.locale) ?? parseReference(tidyReference(reference), c.locale) ?? parseReference(reference, "es") ?? parseReference(reference, "en");
  if (!ref) throw new ToolError(`No entiendo la referencia "${reference}". Escribila como Juan 3:16-18.`);
  const bible = await loadBible(versionId);
  const verses = getPassage(bible, ref);
  if (verses.length === 0) throw new ToolError(`"${reference}" no existe en esta versión.`);
  return { versionId, ref, verses };
}

interface LrclibResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  lyrics: string;
}

type Handlers = { [N in ToolName]: (input: ToolInput<N>, c: ExecutorContext) => Promise<string> };

const handlers: Handlers = {
  async search_lyrics({ query }, c) {
    const res = await fetch(`/api/lyrics/search?q=${encodeURIComponent(query)}`).catch(() => null);
    if (res?.status === 429) throw new ToolError("Se hicieron muchas búsquedas seguidas. Hay que esperar un minuto.");
    if (!res?.ok) throw new ToolError("La base de letras no responde ahora. La persona puede pegar la letra en el chat.");
    const { results } = (await res.json()) as { results: LrclibResult[] };
    // Suele haber muchas copias de la misma letra: se deja una por texto.
    const seen = new Set<string>();
    const unique = results.filter((r) => {
      const key = normalize(sourceLines(r.lyrics).join(" ")).slice(0, 400);
      return key && !seen.has(key) && seen.add(key);
    });
    if (unique.length === 0) return "Sin resultados. Probá con otra forma del título, con el artista o con una frase de la letra.";
    for (const r of unique) c.sources.set(r.id, { text: r.lyrics, title: r.title, author: r.artist });
    const [first, ...rest] = unique.slice(0, 8);
    const meta = (r: LrclibResult) => {
      const lines = sourceLines(r.lyrics);
      return { source_id: r.id, title: r.title, artist: r.artist, album: r.album, lines: lines.length, starts: lines.slice(0, 2) };
    };
    return `${json({ first: meta(first), others: rest.map(meta) })}\n\nLetra de ${first.id}:\n${numberedText(first.lyrics)}`;
  },

  async read_lyrics({ source_id }, c) {
    const s = c.sources.get(source_id);
    if (!s) throw new ToolError(`No tengo la fuente ${source_id}. Volvé a buscar con search_lyrics.`);
    return `${s.title ?? ""} · ${s.author ?? ""}\n${numberedText(s.text)}`;
  },

  async search_library({ query }, c) {
    const songs = await librarySongs(c);
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const text = (s: Song) => normalize(`${s.title} ${s.author} ${s.tags.join(" ")} ${s.sections.map((x) => x.text).join(" ")}`);
    const found = songs.filter((s) => words.every((w) => text(s).includes(w)));
    return json({
      total_in_library: songs.length,
      matches: found.length,
      songs: found.slice(0, 25).map((s) => ({ song_id: s.id, title: s.title, author: s.author, key: s.key || undefined, sections: s.sections.length })),
    });
  },

  async read_song({ song_id }, c) {
    const song = await getSong(c, song_id);
    const text = song.sections.map((s) => s.text).join("\n\n");
    const sourceId = `song:${song.id}`;
    c.sources.set(sourceId, { text, title: song.title, author: song.author, songId: song.id });
    let n = 0;
    const sections = song.sections.map((s) => {
      const count = sourceLines(s.text).length;
      const range = count ? `${n + 1}-${n + count}` : "sin texto";
      n += count;
      return { id: s.id, type: s.type, label: s.label, lines: range, slides: songSlides({ ...song, sections: [s], arrangements: [] }, null, c.prefs.linesPerSlide).map((x) => x.lines.length) };
    });
    return `${json({ song_id, source_id: sourceId, title: song.title, author: song.author, key: song.key, ccli: song.ccli, sections, order: song.arrangements[0]?.order ?? [], arrangements: song.arrangements.length })}\n\nLetra:\n${numberedText(text)}`;
  },

  async save_song(input, c) {
    needEdit(c);
    const source = c.sources.get(input.source_id);
    if (!source) throw new ToolError(`No tengo la fuente ${input.source_id}. Volvé a leerla con search_lyrics o read_song.`);
    const old = input.song_id ? await getSong(c, input.song_id) : null;
    if (!old) {
      const songs = await librarySongs(c);
      const same = songs.find((s) => normalize(s.title) === normalize(input.title));
      if (same && !input.allow_duplicate) throw new ToolError(`Ya hay una canción "${same.title}" (${same.author || "sin autor"}) en la biblioteca, song_id ${same.id}. Usá esa, reemplazala con song_id, o pasá allow_duplicate si la persona quiere otra versión.`);
      if (!canAdd(c.plan, "songs", songs.length)) throw new ToolError(`Llegó al tope de ${PLANS[c.plan].maxSongs} canciones de su plan. Con Premium son ilimitadas.`);
    }
    const built = buildSong(sourceLines(source.text), input, c.locale, uid, new Map(old?.sections.map((s) => [s.id, s])));
    const fields = { sections: built.sections, title: input.title, author: input.author ?? old?.author ?? source.author ?? "", key: input.key ?? old?.key ?? "", tags: input.tags ?? old?.tags ?? [] };
    const name = c.locale === "en" ? "Default" : "Predeterminado";
    let song: Song;
    let undo: () => Promise<void>;
    if (old) {
      const ids = new Set(built.sections.map((s) => s.id));
      const [main, ...rest] = old.arrangements;
      const arrangements = [
        { id: main?.id ?? uid(), name: main?.name ?? name, order: built.order },
        ...rest.map((a) => ({ ...a, order: a.order.filter((id) => ids.has(id)) })).filter((a) => a.order.length),
      ];
      await patchRecord<Song>("songs", old.id, { ...fields, arrangements });
      song = { ...old, ...fields, arrangements };
      undo = async () => {
        await patchRecord<Song>("songs", old.id, { sections: old.sections, arrangements: old.arrangements, title: old.title, author: old.author, key: old.key, tags: old.tags });
        await notifySong(old.id);
      };
    } else {
      song = newSong(c.workspaceId, { ...fields, arrangements: [{ id: uid(), name, order: built.order }] });
      await insertRecord("songs", song);
      undo = () => softDelete("songs", song.id);
    }
    if (old) await notifySong(old.id);
    c.onCard({
      id: uid(),
      icon: "song",
      title: old ? c.t("ai.card.songUpdated", { name: song.title }) : c.t("ai.card.songAdded", { name: song.title }),
      detail: c.t("ai.card.songDetail", { sections: built.sections.length, slides: built.slideCount }),
      // Cada sección una vez, aunque se repita en el arreglo.
      preview: songSlides({ ...song, arrangements: [] }, null, c.prefs.linesPerSlide).slice(0, PREVIEW).map((s) => s.lines),
      open: { page: "letras", songId: song.id },
      undo,
    });
    const lines = sourceLines(source.text);
    return json({
      ok: true,
      song_id: song.id,
      sections: built.sections.map((s) => ({ id: s.id, label: s.label })),
      slides: built.slideCount,
      ...(built.unused.length ? { unused_lines: built.unused.map((n) => `${n}| ${lines[n - 1]}`) } : {}),
      ...(built.long.length ? { long_rows: built.long.slice(0, 12) } : {}),
    });
  },

  async add_song_to_service({ song_id, section }, c) {
    const song = await getSong(c, song_id);
    const item: ServiceItem = { id: uid(), kind: "song", song_id, arrangement_id: song.arrangements[0]?.id ?? null, duration_sec: 300 };
    const { service, undo } = await insertItem(c, item, section);
    c.onCard({ id: uid(), icon: "service", title: c.t("ai.card.inService", { name: song.title }), detail: [service.title, section].filter(Boolean).join(" · "), open: { page: "presentar" }, undo });
    return json({ ok: true, item_id: item.id, service: service.title });
  },

  async bible_lookup({ reference, version }, c) {
    const p = await passage(c, reference, version);
    const shown = p.verses.slice(0, 60);
    const cross = p.ref.chapter !== p.ref.endChapter;
    return `${formatReference(p.ref, c.locale)} · ${versionInfo(p.versionId)?.name} (version: ${p.versionId})\n${shown.map((v) => `${cross ? `${v.chapter}:` : ""}${v.verse}| ${v.text}`).join("\n")}${p.verses.length > shown.length ? `\n(${p.verses.length - shown.length} versículos más: pedí un tramo más corto)` : ""}`;
  },

  async bible_search({ query, version }, c) {
    const versionId = resolveVersion(c, version);
    const hits = searchText(await loadBible(versionId), query, c.locale, 30);
    if (!hits.length) return `Sin resultados en ${versionInfo(versionId)?.name}. Probá con menos palabras o con otras que use esa versión.`;
    return hits.map((h) => `${h.reference} | ${h.text}`).join("\n");
  },

  async add_scripture({ reference, version, item_id, breaks, section }, c) {
    needOperate(c);
    const p = await passage(c, reference, version);
    const cuts = breaks?.length ? resolveBreaks(p.verses, breaks) : undefined;
    const label = formatReference(p.ref, c.locale);
    const opts = { maxLines: c.prefs.linesPerSlide, locale: c.locale };
    const slides = cuts
      ? splitPassageAt(p.verses, p.ref, c.locale, "", cuts).map((s) => s.lines)
      : (await scriptureToSlides(label, p.versionId, opts, "preview")).map((s) => s.lines);
    let id = item_id;
    let service: Service;
    let undo: () => Promise<void>;
    if (item_id) {
      const cur = await currentService(c);
      const old = cur?.items.find((i) => i.id === item_id);
      if (!cur || old?.kind !== "scripture") throw new ToolError(`El ítem ${item_id} no es un pasaje del servicio abierto. Usá read_service.`);
      const swap = (next: ServiceItem) => mutateRecord<Service>("services", cur.id, (s) => ({ items: s.items.map((i) => (i.id === item_id ? next : i)) }));
      await swap({ ...old, reference: label, version_id: p.versionId, breaks: cuts });
      service = cur;
      undo = () => swap(old);
    } else {
      id = uid();
      ({ service, undo } = await insertItem(c, { id, kind: "scripture", reference: label, version_id: p.versionId, duration_sec: 120, ...(cuts ? { breaks: cuts } : {}) }, section));
    }
    c.onCard({
      id: uid(),
      icon: "bible",
      title: item_id ? c.t("ai.card.passageUpdated", { name: label }) : c.t("ai.card.inService", { name: label }),
      detail: c.t("ai.card.passageDetail", { version: versionInfo(p.versionId)?.abbreviation ?? "", slides: slides.length }),
      preview: slides.slice(0, PREVIEW),
      open: { page: "presentar" },
      undo,
    });
    const long = slides.filter((s) => s.join(" ").length > 240 || s.length > 6).map((s) => s.join(" / ").slice(0, 80));
    return json({ ok: true, item_id: id, service: service.title, slides: slides.length, ...(long.length ? { slides_too_long: long } : {}) });
  },

  async read_service(_input, c) {
    const service = await currentService(c);
    const songs = new Map((await librarySongs(c)).map((s) => [s.id, s]));
    const all = (await getDB().services.where("workspace_id").equals(c.workspaceId).toArray())
      .filter((s) => !s.deleted_at)
      .sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""));
    return json({
      open: service ? { title: service.title, starts_at: service.starts_at, items: service.items.map((i) => ({ item_id: i.id, kind: i.kind, name: itemName(i, songs), ...(i.kind === "song" ? { song_id: i.song_id } : {}) })) } : null,
      others: all.filter((s) => s.id !== service?.id).slice(0, 10).map((s) => ({ title: s.title, starts_at: s.starts_at })),
    });
  },

  async create_service({ title, starts_at, sections }, c) {
    needOperate(c);
    const date = starts_at ? new Date(starts_at) : null;
    if (date && Number.isNaN(date.getTime())) throw new ToolError("La fecha no es válida. Usá AAAA-MM-DDTHH:mm.");
    const key = `current-service:${c.workspaceId}`;
    const before = (await getDB().meta.get(key))?.value as string | undefined;
    const items: ServiceItem[] = (sections ?? []).map((s, i) => ({ id: uid(), kind: "header", title: s, color: HEADER_COLORS[i % HEADER_COLORS.length], duration_sec: 0 }));
    const service = newService(c.workspaceId, { title, starts_at: date?.toISOString() ?? null, items });
    await insertRecord("services", service);
    await setMeta(key, service.id);
    c.onCard({
      id: uid(),
      icon: "service",
      title: c.t("ai.card.serviceCreated", { name: title }),
      detail: [date?.toLocaleString(c.locale, { dateStyle: "medium", timeStyle: "short" }), sections?.join(", ")].filter(Boolean).join(" · "),
      open: { page: "presentar" },
      undo: async () => {
        await softDelete("services", service.id);
        if (before) c.setCurrentService(before);
      },
    });
    return json({ ok: true, service: title, sections });
  },

  async add_service_item({ kind, text, subtitle, section }, c) {
    const base = { id: uid(), duration_sec: kind === "header" ? 0 : 60 };
    const used = (await currentService(c))?.items.filter((i) => i.kind === "header").length ?? 0;
    const item: ServiceItem =
      kind === "header" ? { ...base, kind, title: text, color: HEADER_COLORS[used % HEADER_COLORS.length] } : kind === "title" ? { ...base, kind, title: text, subtitle: subtitle ?? "" } : { ...base, kind, text };
    const { service, undo } = await insertItem(c, item, section);
    c.onCard({ id: uid(), icon: "service", title: c.t("ai.card.inService", { name: text.slice(0, 60) }), detail: service.title, open: { page: "presentar" }, undo });
    return json({ ok: true, item_id: item.id });
  },

  async move_service_item({ item_id, after_id }, c) {
    needOperate(c);
    const service = await currentService(c);
    const item = service?.items.find((i) => i.id === item_id);
    if (!service || !item) throw new ToolError(`No está el ítem ${item_id}. Usá read_service.`);
    if (after_id === item_id || (after_id && !service.items.some((i) => i.id === after_id))) throw new ToolError("after_id no es válido. Usá read_service.");
    const before = service.items.map((i) => i.id);
    await mutateRecord<Service>("services", service.id, (s) => {
      const moved = s.items.find((i) => i.id === item_id);
      if (!moved) return {};
      const rest = s.items.filter((i) => i.id !== item_id);
      rest.splice(after_id ? rest.findIndex((i) => i.id === after_id) + 1 : 0, 0, moved);
      return { items: rest };
    });
    const songs = new Map((await librarySongs(c)).map((s) => [s.id, s]));
    c.onCard({
      id: uid(),
      icon: "service",
      title: c.t("ai.card.moved", { name: itemName(item, songs) }),
      detail: service.title,
      open: { page: "presentar" },
      undo: () =>
        mutateRecord<Service>("services", service.id, (s) => {
          const pos = (id: string) => (before.includes(id) ? before.indexOf(id) : before.length);
          return { items: [...s.items].sort((a, b) => pos(a.id) - pos(b.id)) };
        }),
    });
    return json({ ok: true });
  },

  async remove_service_item({ item_id }, c) {
    needOperate(c);
    const service = await currentService(c);
    const at = service?.items.findIndex((i) => i.id === item_id) ?? -1;
    if (!service || at < 0) throw new ToolError(`No está el ítem ${item_id}. Usá read_service.`);
    const item = service.items[at];
    await mutateRecord<Service>("services", service.id, (s) => ({ items: s.items.filter((i) => i.id !== item_id) }));
    const songs = new Map((await librarySongs(c)).map((s) => [s.id, s]));
    c.onCard({
      id: uid(),
      icon: "service",
      title: c.t("ai.card.removed", { name: itemName(item, songs) }),
      detail: service.title,
      open: { page: "presentar" },
      undo: () => mutateRecord<Service>("services", service.id, (s) => (s.items.some((i) => i.id === item.id) ? {} : { items: [...s.items.slice(0, at), item, ...s.items.slice(at)] })),
    });
    return json({ ok: true });
  },

  async open_page({ page, song_id }, c) {
    if (song_id) await getSong(c, song_id);
    c.openPage(song_id ? "letras" : page, song_id);
    return "Listo, está en esa página.";
  },

  async show_me({ target, note }, c) {
    if (await c.showMe(target, note)) return "Quedó señalado en la pantalla por unos segundos.";
    throw new ToolError("Ese elemento no está a la vista (puede ser por el tamaño de la ventana o el rol). Explicá dónde está con palabras.");
  },

  async check_status(_input, c) {
    const sync = getSyncSnapshot();
    const songs = await librarySongs(c);
    const est = await navigator.storage?.estimate?.().catch(() => null);
    const service = await currentService(c);
    return json({
      online: navigator.onLine,
      mode: c.mode === "local" ? "local (sin cuenta, todo en este equipo)" : "nube",
      save: { state: sync.save, pending: sync.pending, error: sync.error, last_sync: sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toISOString() : null },
      plan: c.plan,
      role: c.role,
      songs: songs.length,
      songs_limit: PLANS[c.plan].maxSongs,
      songs_not_synced: songs.filter((s) => s._syncError).length,
      on_air: {
        slide: c.live.slide ? { text: c.live.slide.lines.join(" / ").slice(0, 120), kind: c.live.slide.kind } : null,
        black: c.live.blackout,
        logo: c.live.logo,
        text_hidden: c.live.clearText,
        background: c.live.background?.name ?? null,
      },
      open_service: service?.title ?? null,
      bible_version: c.prefs.bibleVersion,
      lines_per_slide: c.prefs.linesPerSlide,
      multi_screen_supported: "getScreenDetails" in window,
      storage_mb: est?.usage ? Math.round(est.usage / 1e6) : null,
      browser: navigator.userAgent,
    });
  },

  async set_lines_per_slide({ lines }, c) {
    const before = c.prefs.linesPerSlide;
    c.setPrefs({ linesPerSlide: lines });
    c.onCard({ id: uid(), icon: "settings", title: c.t("ai.card.lines", { n: lines }), detail: c.t("settings.presentation"), open: { page: "ajustes" }, undo: async () => c.setPrefs({ linesPerSlide: before }) });
    return json({ ok: true, before });
  },
};

export async function runTool(name: string, input: unknown, c: ExecutorContext): Promise<ToolOutcome> {
  if (!isToolName(name)) return { content: `No existe la herramienta ${name}.`, isError: true };
  const parsed = TOOL_SCHEMAS[name].schema.safeParse(input);
  if (!parsed.success) return { content: `Entrada inválida: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ").slice(0, 600)}`, isError: true };
  try {
    return { content: await (handlers[name] as (i: unknown, c: ExecutorContext) => Promise<string>)(parsed.data, c) };
  } catch (e) {
    if (e instanceof ToolError || e instanceof LyricsError || e instanceof PassageError) return { content: e.message, isError: true };
    console.error("[asistente]", name, e);
    return { content: "Falló en este equipo. Contáselo a la persona y proponé otro camino.", isError: true };
  }
}
