"use client";
import { demoContentEnabled } from "@/lib/onboarding/demo";

/**
 * Biblioteca de medios: archivos de imagen/video, loops generativos y anuncios.
 * Se guarda primero en IndexedDB (funciona sin conexión) y el motor de
 * sincronización la sube a Supabase cuando hay sesión en la nube.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { createContext, createElement, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { getDB } from "@/lib/db/database";
import { emitWrite } from "@/lib/db/repo";
import { ensureMediaDownloaded } from "@/lib/sync/library";
import type { AnnouncementDeck, AnnouncementSlide, FolderRecord, LibraryTable, LoopRecord, MediaRecord } from "@/lib/db/types";
import { DEFAULT_LOOP, type LoopConfig } from "@/lib/loops/presets";
import { uid } from "@/lib/utils";
import { designTitle } from "@/lib/design/ops";

export const MAX_MEDIA_BYTES = 300 * 1024 * 1024;

/** Imagen o video de la biblioteca (las tipografías del kit de marca no se listan acá). */
export type VisualMedia = MediaRecord & { type: "image" | "video" };
export const isVisual = (r: MediaRecord): r is VisualMedia => r.type === "image" || r.type === "video";

export function useMediaList(workspaceId: string | undefined): VisualMedia[] | undefined {
  return useLiveQuery(
    async () =>
      workspaceId
        ? (await getDB().media.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at).toArray())
            .filter(isVisual)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
        : [],
    [workspaceId],
  );
}

/** Tipografías subidas para el kit de marca. */
export function useFontFiles(workspaceId: string | undefined): MediaRecord[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? getDB().media.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at && r.type === "font").toArray() : []),
    [workspaceId],
  );
}

export const MAX_FONT_BYTES = 2 * 1024 * 1024;

/** Sube una tipografía woff2/woff/ttf/otf para el kit de marca. */
export async function addFontFile(workspaceId: string, file: File): Promise<MediaRecord> {
  if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new Error("UNSUPPORTED");
  if (file.size > MAX_FONT_BYTES) throw new Error("TOO_BIG");
  const now = new Date().toISOString();
  const record: MediaRecord = {
    id: uid(),
    workspace_id: workspaceId,
    name: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
    type: "font",
    mime: file.type || "font/woff2",
    size: file.size,
    blob: file,
    thumb: null,
    has_thumb: false,
    created_at: now,
    updated_at: now,
    uploaded: false,
    folder_id: null,
    _dirty: 1,
    _needsUpload: 1,
  };
  await getDB().media.put(record);
  emitWrite();
  return record;
}

export function useLoops(workspaceId: string | undefined): LoopRecord[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? (await getDB().loops.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at).toArray()).sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : []),
    [workspaceId],
  );
}

export function useDecks(workspaceId: string | undefined): AnnouncementDeck[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? (await getDB().decks.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at).toArray()).sort((a, b) => a.name.localeCompare(b.name)) : []),
    [workspaceId],
  );
}

/**
 * Pantallas que no tienen la biblioteca en este navegador (enlaces de salida, control remoto):
 * los archivos se piden por otra dirección. `get` puede devolver null mientras la consigue y
 * avisar con `subscribe` cuando la tiene.
 */
export interface MediaResolver {
  get: (id: string, which: "blob" | "thumb") => string | null;
  subscribe: (onChange: () => void) => () => void;
}
const MediaResolverContext = createContext<MediaResolver | null>(null);
export function MediaResolverProvider({ resolve, children }: { resolve: MediaResolver | null; children: ReactNode }) {
  return createElement(MediaResolverContext.Provider, { value: resolve }, children);
}
const noSubscribe = () => () => undefined;

/** URL de objeto para un archivo de la biblioteca; se libera al desmontar. */
export function useMediaUrl(id: string | null | undefined, which: "blob" | "thumb" = "blob"): string | null {
  const resolver = useContext(MediaResolverContext);
  const remote = useSyncExternalStore(
    resolver?.subscribe ?? noSubscribe,
    () => (resolver && id ? resolver.get(id, which) : null),
    () => null,
  );
  const local = useLocalMediaUrl(resolver ? null : id, which);
  return resolver ? remote : local;
}

function useLocalMediaUrl(id: string | null | undefined, which: "blob" | "thumb"): string | null {
  const record = useLiveQuery(async () => (id ? getDB().media.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string | null>(null);
  const blob = record ? (which === "thumb" ? (record.thumb ?? record.blob) : record.blob) : null;
  const missing = Boolean(record && !record.deleted_at && !record.blob && (which === "blob" || !record.thumb));
  useEffect(() => {
    // Archivo subido desde otro equipo: se descarga una vez y queda guardado aquí.
    if (missing && id) void ensureMediaDownloaded(id, which);
  }, [missing, id, which]);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL de objeto solo existe en el navegador
    setUrl(u);
    return () => {
      URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [blob]);
  return blob ? url : null;
}

async function makeThumb(file: Blob, type: "image" | "video"): Promise<Blob | null> {
  try {
    const url = URL.createObjectURL(file);
    const source: CanvasImageSource & { width?: number } = await new Promise((resolve, reject) => {
      if (type === "image") {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      } else {
        const video = document.createElement("video");
        video.muted = true;
        video.preload = "auto";
        video.src = url;
        video.onloadeddata = () => {
          video.currentTime = Math.min(1, (video.duration || 2) / 2);
        };
        video.onseeked = () => resolve(video);
        video.onerror = reject;
      }
    });
    const sw = source instanceof HTMLVideoElement ? source.videoWidth : (source as HTMLImageElement).naturalWidth;
    const sh = source instanceof HTMLVideoElement ? source.videoHeight : (source as HTMLImageElement).naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const ctx = canvas.getContext("2d")!;
    const scale = Math.max(320 / sw, 180 / sh);
    ctx.drawImage(source, (320 - sw * scale) / 2, (180 - sh * scale) / 2, sw * scale, sh * scale);
    URL.revokeObjectURL(url);
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.8));
  } catch {
    return null;
  }
}

export async function addMediaFile(workspaceId: string, file: File, folderId: string | null = null): Promise<MediaRecord> {
  const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
  if (!type) throw new Error("UNSUPPORTED");
  if (file.size > MAX_MEDIA_BYTES) throw new Error("TOO_BIG");
  const now = new Date().toISOString();
  const record: MediaRecord = {
    id: uid(),
    workspace_id: workspaceId,
    name: file.name.replace(/\.[^.]+$/, ""),
    type,
    mime: file.type,
    size: file.size,
    blob: file,
    thumb: null,
    created_at: now,
    updated_at: now,
    uploaded: false,
    folder_id: folderId,
    _dirty: 1,
    _needsUpload: 1,
  };
  record.thumb = await makeThumb(file, type);
  record.has_thumb = Boolean(record.thumb);
  await getDB().media.put(record);
  emitWrite();
  return record;
}

/** Baja lógica: se propaga a los demás equipos y libera el archivo local. */
export async function deleteMedia(id: string): Promise<void> {
  const now = new Date().toISOString();
  await getDB().media.update(id, { deleted_at: now, updated_at: now, blob: null, thumb: null, _dirty: 1, _needsUpload: 0 });
  emitWrite();
}

export async function saveLoop(workspaceId: string, name: string, config: LoopConfig, id?: string, folderId: string | null = null): Promise<LoopRecord> {
  const now = new Date().toISOString();
  const existing = id ? await getDB().loops.get(id) : undefined;
  const record: LoopRecord = {
    id: existing?.id ?? uid(),
    workspace_id: workspaceId,
    name,
    config,
    folder_id: existing ? (existing.folder_id ?? null) : folderId,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    _dirty: 1,
  };
  await getDB().loops.put(record);
  emitWrite();
  return record;
}

export async function deleteLoop(id: string): Promise<void> {
  const now = new Date().toISOString();
  await getDB().loops.update(id, { deleted_at: now, updated_at: now, _dirty: 1 });
  emitWrite();
}

/** Id fijo por espacio para los loops de ejemplo: así no se duplican entre equipos. */
function seedId(workspaceId: string, index: number): string {
  return `${workspaceId.slice(0, 24)}${(0xa000 + index).toString(16).padStart(12, "0")}`;
}

/** Carpetas que trae cada espacio. Ids fijos para que todos los equipos generen las mismas. */
export const DEFAULT_FOLDERS = [
  { key: "backgrounds", color: "#0a84ff" },
  { key: "announcements", color: "#64d2ff" },
  { key: "videos", color: "#bf5af2" },
  { key: "events", color: "#ffd60a" },
] as const;
export type DefaultFolderKey = (typeof DEFAULT_FOLDERS)[number]["key"];

export function defaultFolderId(workspaceId: string, key: DefaultFolderKey): string {
  const index = DEFAULT_FOLDERS.findIndex((f) => f.key === key);
  return `${workspaceId.slice(0, 24)}${(0xf000 + index).toString(16).padStart(12, "0")}`;
}

/** Fecha antigua para los ejemplos: cualquier edición o baja real les gana. */
const SEED_DATE = "2000-01-01T00:00:00.000Z";

/** Loops de ejemplo para que la bandeja no arranque vacía. */
export async function seedLoops(workspaceId: string, opts: { force?: boolean } = {}): Promise<void> {
  // Solo en modo demostración (pruebas y capturas): las cuentas reales arrancan vacías.
  if (!opts.force && !demoContentEnabled()) return;
  const db = getDB();
  const seeded = await db.meta.get(`loops-seeded:${workspaceId}`);
  if (seeded) return;
  await db.meta.put({ key: `loops-seeded:${workspaceId}`, value: true });
  const samples: Array<[string, Partial<LoopConfig>]> = [
    ["Aurora", { preset: "aurora" }],
    ["Luces cálidas", { preset: "bokeh", colors: ["#ffc857", "#ff7a45", "#fff3d6"], background: "#0b0803" }],
    ["Olas", { preset: "waves", colors: ["#3d8bff", "#20c9a6", "#7fdbff"], background: "#03080f" }],
    ["Rayos", { preset: "rays", colors: ["#fff3d6", "#ffc857", "#d9b26a"], background: "#070604" }],
    ["Polvo de luz", { preset: "particles", colors: ["#9b6bff", "#ff3d71", "#e9ede6"], background: "#07040d" }],
  ];
  for (const [i, [name, patch]] of samples.entries()) {
    const id = seedId(workspaceId, i);
    if (await db.loops.get(id)) continue;
    await db.loops.put({
      id,
      workspace_id: workspaceId,
      name,
      config: { ...DEFAULT_LOOP, ...patch, seed: 1000 + i * 7919 },
      folder_id: defaultFolderId(workspaceId, "backgrounds"),
      created_at: SEED_DATE,
      updated_at: SEED_DATE,
      _dirty: 1,
    });
  }
  emitWrite();
}

export function newAnnouncementSlide(): AnnouncementSlide {
  return { id: uid(), title: "", body: "", media_id: null, layout: "text", background: null };
}

export async function createDeck(workspaceId: string, name: string, folderId: string | null = null): Promise<AnnouncementDeck> {
  const now = new Date().toISOString();
  const deck: AnnouncementDeck = {
    id: uid(),
    workspace_id: workspaceId,
    name,
    interval_sec: 8,
    slides: [newAnnouncementSlide()],
    folder_id: folderId ?? defaultFolderId(workspaceId, "announcements"),
    created_at: now,
    updated_at: now,
    _dirty: 1,
  };
  await getDB().decks.put(deck);
  emitWrite();
  return deck;
}

export async function updateDeck(id: string, patch: Partial<AnnouncementDeck>): Promise<void> {
  await getDB().decks.update(id, { ...patch, updated_at: new Date().toISOString(), _dirty: 1 });
  emitWrite();
}

/**
 * Cambia las diapositivas de una rotación leyendo la versión guardada dentro de una transacción,
 * así dos ediciones seguidas (título y texto) no se pisan aunque la vista todavía no se refrescó.
 */
export async function updateDeckSlides(
  id: string,
  change: (slides: AnnouncementDeck["slides"]) => AnnouncementDeck["slides"],
): Promise<AnnouncementDeck | undefined> {
  const db = getDB();
  const next = await db.transaction("rw", db.decks, async () => {
    const current = await db.decks.get(id);
    if (!current) return undefined;
    const updated = { ...current, slides: change(current.slides), updated_at: new Date().toISOString(), _dirty: 1 as const };
    await db.decks.put(updated);
    return updated;
  });
  emitWrite();
  return next;
}

export async function getDeck(id: string): Promise<AnnouncementDeck | undefined> {
  return getDB().decks.get(id);
}

export async function deleteDeck(id: string): Promise<void> {
  const now = new Date().toISOString();
  await getDB().decks.update(id, { deleted_at: now, updated_at: now, _dirty: 1 });
  emitWrite();
}

export function deckToSlides(deck: AnnouncementDeck) {
  return deck.slides.map((s, i) => ({
    id: `${deck.id}:${s.id}`,
    kind: "announcement" as const,
    lines: s.title ? [s.title] : [],
    subtitle: s.body || undefined,
    label: (s.design ? designTitle(s.design) : s.title) || `${deck.name} ${i + 1}`,
    group: "announcement" as const,
    mediaId: s.media_id ?? undefined,
    background: s.background,
    layout: s.layout,
    stickers: s.stickers?.length ? s.stickers : undefined,
    design: s.design,
  }));
}

// ───────────────────────────── Carpetas ─────────────────────────────

export function useFolders(workspaceId: string | undefined): FolderRecord[] | undefined {
  return useLiveQuery(
    async () =>
      workspaceId
        ? (await getDB().folders.where("workspace_id").equals(workspaceId).filter((f) => !f.deleted_at).toArray()).sort(
            (a, b) => a.sort - b.sort || a.name.localeCompare(b.name),
          )
        : [],
    [workspaceId],
  );
}

/** Crea las carpetas de fábrica (Fondos, Anuncios, Videos, Eventos) una sola vez por equipo. */
export async function seedFolders(workspaceId: string, names: Record<DefaultFolderKey, string>): Promise<void> {
  const db = getDB();
  const flag = `folders-seeded:${workspaceId}`;
  if (await db.meta.get(flag)) return;
  await db.meta.put({ key: flag, value: true });
  for (const [i, f] of DEFAULT_FOLDERS.entries()) {
    const id = defaultFolderId(workspaceId, f.key);
    if (await db.folders.get(id)) continue;
    await db.folders.put({
      id,
      workspace_id: workspaceId,
      parent_id: null,
      name: names[f.key],
      color: f.color,
      sort: i + 1,
      created_at: SEED_DATE,
      updated_at: SEED_DATE,
      _dirty: 1,
    });
  }
  emitWrite();
}

export async function createFolder(workspaceId: string, name: string, parentId: string | null = null, color = "#8e8e93"): Promise<FolderRecord> {
  const db = getDB();
  const siblings = await db.folders.where("workspace_id").equals(workspaceId).filter((f) => !f.deleted_at && f.parent_id === parentId).toArray();
  // Máximo 2 niveles: una subcarpeta no puede tener hijas.
  const parent = parentId ? await db.folders.get(parentId) : undefined;
  const now = new Date().toISOString();
  const folder: FolderRecord = {
    id: uid(),
    workspace_id: workspaceId,
    parent_id: parent?.parent_id ? parent.parent_id : parentId,
    name: name.trim().slice(0, 80) || "Carpeta",
    color,
    sort: Math.max(0, ...siblings.map((f) => f.sort)) + 1,
    created_at: now,
    updated_at: now,
    _dirty: 1,
  };
  await db.folders.put(folder);
  emitWrite();
  return folder;
}

export async function updateFolder(id: string, patch: Partial<Pick<FolderRecord, "name" | "color" | "sort" | "parent_id">>): Promise<void> {
  await getDB().folders.update(id, { ...patch, updated_at: new Date().toISOString(), _dirty: 1 });
  emitWrite();
}

const ITEM_TABLES = ["media", "loops", "decks"] as const;
type ItemTable = (typeof ITEM_TABLES)[number];

function itemTable(name: ItemTable) {
  const db = getDB();
  return name === "media" ? db.media : name === "loops" ? db.loops : db.decks;
}

/** Borra la carpeta: sus elementos pasan a "Sin carpeta" y sus subcarpetas suben un nivel. */
export async function deleteFolder(id: string): Promise<void> {
  const db = getDB();
  const now = new Date().toISOString();
  await db.transaction("rw", [db.folders, db.media, db.loops, db.decks], async () => {
    await db.folders.update(id, { deleted_at: now, updated_at: now, _dirty: 1 });
    await db.folders.filter((f) => f.parent_id === id && !f.deleted_at).modify({ parent_id: null, updated_at: now, _dirty: 1 });
    for (const name of ITEM_TABLES) {
      await (itemTable(name) as unknown as { filter: (fn: (r: { folder_id?: string | null }) => boolean) => { modify: (p: object) => Promise<number> } })
        .filter((r) => r.folder_id === id)
        .modify({ folder_id: null, updated_at: now, _dirty: 1 });
    }
  });
  emitWrite();
}

export type LibraryItemRef = { table: Exclude<LibraryTable, "folders" | "brand" | "templates">; id: string };

export async function moveToFolder(ref: LibraryItemRef, folderId: string | null): Promise<void> {
  const table = itemTable(ref.table) as unknown as { update: (id: string, p: object) => Promise<number> };
  await table.update(ref.id, { folder_id: folderId, updated_at: new Date().toISOString(), _dirty: 1 });
  emitWrite();
}
