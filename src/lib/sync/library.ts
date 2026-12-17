/**
 * Sincronización de la biblioteca (loops, rotaciones de anuncios y medios).
 * - Registros chicos: gana el `updated_at` más nuevo (RPC `library_upsert`), bajas lógicas.
 * - Archivos: primero se registra la fila (el servidor controla el cupo del plan), después se
 *   sube a Storage (`<workspace>/<id>` y `<workspace>/<id>.thumb.jpg`) y se marca `uploaded`.
 * - Los demás equipos bajan la miniatura enseguida y el archivo completo recién cuando se usa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Table } from "dexie";
import { getDB, getMeta, setMeta } from "@/lib/db/database";
import type { LibraryMeta, LibraryTable, MediaRecord } from "@/lib/db/types";
import { parsePlanLimitError } from "@/lib/plans";
import { getSupabase } from "@/lib/supabase/client";
import { setSyncSnapshot } from "./status";

export const LIBRARY_TABLES: LibraryTable[] = ["folders", "brand", "loops", "decks", "media", "templates"];
export const BUCKET = "media";

export const REMOTE_TABLE: Record<LibraryTable, string> = {
  folders: "media_folders",
  loops: "loops",
  decks: "announcement_decks",
  media: "media_files",
  brand: "brand_kits",
  templates: "design_templates",
};

const FIELDS: Record<LibraryTable, string[]> = {
  folders: ["id", "workspace_id", "parent_id", "name", "color", "sort", "created_at", "updated_at", "deleted_at"],
  loops: ["id", "workspace_id", "name", "config", "folder_id", "created_at", "updated_at", "deleted_at"],
  decks: ["id", "workspace_id", "name", "interval_sec", "slides", "folder_id", "created_at", "updated_at", "deleted_at"],
  brand: ["id", "workspace_id", "palette", "fonts", "logos", "styles", "transition", "church", "created_at", "updated_at", "deleted_at"],
  media: ["id", "workspace_id", "name", "type", "mime", "size", "has_thumb", "uploaded", "folder_id", "meta", "created_at", "updated_at", "deleted_at"],
  templates: ["id", "workspace_id", "name", "kind", "data", "created_at", "updated_at", "deleted_at"],
};

const PAGE = 500;
const OVERLAP_MS = 5000;

type LocalRow = LibraryMeta & { id: string; workspace_id: string } & Record<string, unknown>;

function tableOf(name: LibraryTable): Table<LocalRow, string> {
  const db = getDB();
  const table =
    name === "folders" ? db.folders : name === "brand" ? db.brand : name === "loops" ? db.loops : name === "decks" ? db.decks : name === "templates" ? db.templates : db.media;
  return table as unknown as Table<LocalRow, string>;
}

export const mediaPath = (workspaceId: string, id: string) => `${workspaceId}/${id}`;
export const thumbPath = (workspaceId: string, id: string) => `${workspaceId}/${id}.thumb.jpg`;

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);

/** Solo las columnas del servidor. */
export function toRemoteRow(name: LibraryTable, record: object): Record<string, unknown> {
  const src = record as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of FIELDS[name]) if (key in src) out[key] = src[key] ?? null;
  return out;
}

/**
 * Combina una fila del servidor con el registro local. Conserva los archivos ya
 * descargados y descarta cambios locales más viejos que el servidor.
 */
export function mergeRemoteRow(name: LibraryTable, local: LocalRow | undefined, remote: Record<string, unknown>): LocalRow | null {
  // Lo local pendiente gana si es igual o más nuevo (igual = misma versión aún sin confirmar, p. ej. un archivo sin subir).
  if (local?._dirty && time(local.updated_at) >= time(remote.updated_at as string)) return null;
  const merged: LocalRow = {
    ...(local ?? {}),
    ...(remote as LocalRow),
    _dirty: 0,
    _syncError: null,
  };
  delete (merged as Record<string, unknown>).updated_by;
  if (name === "media") {
    const m = merged as unknown as MediaRecord;
    if (m.deleted_at) {
      m.blob = null;
      m.thumb = null;
    } else {
      m.blob = (local as unknown as MediaRecord | undefined)?.blob ?? null;
      m.thumb = (local as unknown as MediaRecord | undefined)?.thumb ?? null;
    }
    m._needsUpload = 0;
  }
  return merged;
}

export async function countLibraryPending(workspaceId: string): Promise<number> {
  let total = 0;
  for (const name of LIBRARY_TABLES) {
    total += await tableOf(name)
      .where("workspace_id")
      .equals(workspaceId)
      .filter((r) => r._dirty === 1 && !r._syncError?.startsWith("PLAN_LIMIT"))
      .count();
  }
  return total;
}

async function upsert(supabase: SupabaseClient, name: LibraryTable, row: Record<string, unknown>) {
  return supabase.rpc("library_upsert", { p_table: REMOTE_TABLE[name], p_row: row });
}

async function markError(name: LibraryTable, id: string, message: string): Promise<void> {
  const limit = parsePlanLimitError(message);
  await tableOf(name).update(id, { _syncError: limit ? `PLAN_LIMIT:${limit}` : message });
  if (limit) setSyncSnapshot({ planLimit: limit });
}

/** Guarda la respuesta del servidor si nadie editó el registro mientras tanto. */
async function settle(name: LibraryTable, sent: LocalRow, remote: Record<string, unknown>): Promise<void> {
  const table = tableOf(name);
  await getDB().transaction("rw", table, async () => {
    const current = (await table.get(sent.id)) as LocalRow | undefined;
    if (current && current.updated_at !== sent.updated_at) return; // hubo ediciones: queda pendiente
    const merged = mergeRemoteRow(name, { ...(current ?? sent), _dirty: 0 }, remote);
    if (merged) await table.put(merged as never);
  });
}

async function uploadFiles(supabase: SupabaseClient, record: MediaRecord): Promise<void> {
  if (!record.blob) throw new Error("MEDIA_BLOB_MISSING");
  const storage = supabase.storage.from(BUCKET);
  const main = await storage.upload(mediaPath(record.workspace_id, record.id), record.blob, {
    upsert: true,
    contentType: record.mime || undefined,
    cacheControl: "31536000",
  });
  if (main.error) throw main.error;
  if (record.thumb) {
    const thumb = await storage.upload(thumbPath(record.workspace_id, record.id), record.thumb, {
      upsert: true,
      contentType: "image/jpeg",
      cacheControl: "31536000",
    });
    if (thumb.error) throw thumb.error;
  }
}

export async function pushLibrary(supabase: SupabaseClient, workspaceId: string, isNetworkError: (e: unknown) => boolean): Promise<void> {
  // Reparación: archivos que tenemos aquí pero que el servidor no marca como subidos se vuelven a subir.
  await getDB()
    .media.where("workspace_id")
    .equals(workspaceId)
    .filter((m) => Boolean(m.blob) && !m.uploaded && !m.deleted_at && !m._needsUpload)
    .modify({ _needsUpload: 1, _dirty: 1, _syncError: null });

  for (const name of LIBRARY_TABLES) {
    const dirty = (await tableOf(name)
      .where("workspace_id")
      .equals(workspaceId)
      .filter((r) => r._dirty === 1)
      .toArray()) as unknown as LocalRow[];

    for (const record of dirty) {
      if (record._syncError?.startsWith("PLAN_LIMIT")) continue;
      const media = name === "media" ? (record as unknown as MediaRecord) : null;

      if (media && media._needsUpload && !media.deleted_at) {
        // 1) fila (control de cupo), 2) archivo, 3) marca de subido.
        const first = await upsert(supabase, name, toRemoteRow(name, { ...media, uploaded: false }));
        if (first.error) {
          if (isNetworkError(first.error)) throw first.error;
          await markError(name, media.id, first.error.message);
          continue;
        }
        try {
          await uploadFiles(supabase, media);
        } catch (error) {
          if (isNetworkError(error)) throw error;
          await markError(name, media.id, String((error as Error)?.message ?? error));
          continue;
        }
        const now = new Date().toISOString();
        await tableOf("media").update(media.id, { _needsUpload: 0, uploaded: true, updated_at: now });
        const done = { ...media, uploaded: true, updated_at: now, _needsUpload: 0 as const };
        const second = await upsert(supabase, name, toRemoteRow(name, done));
        if (second.error) {
          if (isNetworkError(second.error)) throw second.error;
          await markError(name, media.id, second.error.message);
          continue;
        }
        await settle(name, done as unknown as LocalRow, second.data as Record<string, unknown>);
        continue;
      }

      const { data, error } = await upsert(supabase, name, toRemoteRow(name, record));
      if (error) {
        if (isNetworkError(error)) throw error;
        await markError(name, record.id, error.message);
        continue;
      }
      if (media?.deleted_at) {
        // Libera espacio en Storage; si falla, el archivo queda huérfano pero invisible.
        await supabase.storage
          .from(BUCKET)
          .remove([mediaPath(workspaceId, media.id), thumbPath(workspaceId, media.id)])
          .catch(() => undefined);
      }
      await settle(name, record, data as Record<string, unknown>);
    }
  }
}

export async function pullLibrary(supabase: SupabaseClient, workspaceId: string): Promise<void> {
  for (const name of LIBRARY_TABLES) {
    const table = tableOf(name);
    const cursorKey = `cursor:${workspaceId}:${name}`;
    let cursor = (await getMeta<string>(cursorKey)) ?? "1970-01-01T00:00:00Z";
    const thumbs: string[] = [];
    for (;;) {
      const since = new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString();
      const { data, error } = await supabase
        .from(REMOTE_TABLE[name])
        .select("*")
        .eq("workspace_id", workspaceId)
        .gt("server_updated_at", since)
        .order("server_updated_at", { ascending: true })
        .limit(PAGE);
      if (error) throw error;
      const rows = (data ?? []) as Record<string, unknown>[];
      if (rows.length === 0) break;

      await getDB().transaction("rw", table, async () => {
        for (const row of rows) {
          const local = (await table.get(row.id as string)) as LocalRow | undefined;
          const merged = mergeRemoteRow(name, local, row);
          if (!merged) continue;
          await table.put(merged as never);
          const m = merged as unknown as MediaRecord;
          if (name === "media" && !m.deleted_at && m.uploaded && m.has_thumb && !m.thumb) thumbs.push(m.id);
        }
      });

      const last = rows[rows.length - 1].server_updated_at as string;
      if (last === cursor) break;
      cursor = last;
      await setMeta(cursorKey, cursor);
      if (rows.length < PAGE) break;
    }
    for (const id of thumbs) void ensureMediaDownloaded(id, "thumb");
  }
}

const downloads = new Map<string, Promise<void>>();

/** Descarga (una sola vez) el archivo o la miniatura de un medio subido desde otro equipo. */
export function ensureMediaDownloaded(id: string, which: "blob" | "thumb"): Promise<void> {
  const key = `${id}:${which}`;
  const pending = downloads.get(key);
  if (pending) return pending;
  const job = (async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const record = await getDB().media.get(id);
    if (!record || record.deleted_at || !record.uploaded) return;
    if (which === "blob" ? record.blob : record.thumb) return;
    const wantThumb = which === "thumb" && record.has_thumb;
    const path = wantThumb ? thumbPath(record.workspace_id, id) : mediaPath(record.workspace_id, id);
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) return;
    const blob = wantThumb ? data : new Blob([data], { type: record.mime || data.type });
    await getDB().media.update(id, wantThumb ? { thumb: blob } : { blob });
  })().finally(() => {
    // Permite reintentar más tarde si falló.
    setTimeout(() => downloads.delete(key), 30_000);
  });
  downloads.set(key, job);
  return job;
}
