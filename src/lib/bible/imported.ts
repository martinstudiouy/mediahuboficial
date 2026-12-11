"use client";

/**
 * Biblias importadas por la iglesia. Se guardan como archivos de la biblioteca
 * (type "bible"): JSON comprimido con gzip en IndexedDB, para usarlas sin
 * conexión, y con la nube se suben al bucket privado del espacio respetando el
 * cupo de almacenamiento. El id de versión es "imp-<id del archivo>".
 */
import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo } from "react";
import { getDB } from "@/lib/db/database";
import { emitWrite } from "@/lib/db/repo";
import type { MediaRecord } from "@/lib/db/types";
import { ensureMediaDownloaded } from "@/lib/sync/library";
import { uid } from "@/lib/utils";
import type { Locale } from "./books";
import type { BibleData } from "./data";
import { registerImportedVersions, type BibleVersionInfo } from "./versions";

export const BIBLE_MIME = "application/x-mediahub-bible+gzip";
export const IMPORTED_PREFIX = "imp-";

export const importedVersionId = (mediaId: string) => `${IMPORTED_PREFIX}${mediaId}`;
export const isImportedVersion = (id: string) => id.startsWith(IMPORTED_PREFIX);

export interface ImportedBibleMeta {
  abbreviation: string;
  lang: Locale;
  license: string;
  verses: number;
  books: number;
  format: string;
}

export function toVersionInfo(r: MediaRecord): BibleVersionInfo {
  const m = (r.meta ?? {}) as Partial<ImportedBibleMeta>;
  return {
    id: importedVersionId(r.id),
    name: r.name,
    abbreviation: m.abbreviation || r.name.slice(0, 8).toUpperCase(),
    lang: (m.lang as Locale) || "es",
    license: m.license || "",
    bundled: true,
    imported: true,
  };
}

/** Biblias importadas del espacio (registra su información para versionInfo). */
export function useImportedBibles(workspaceId: string | undefined): MediaRecord[] | undefined {
  const list = useLiveQuery(
    async () =>
      workspaceId
        ? (await getDB().media.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at && r.type === "bible").toArray()).sort((a, b) =>
            a.name.localeCompare(b.name),
          )
        : [],
    [workspaceId],
  );
  useEffect(() => {
    if (list) registerImportedVersions(list.map(toVersionInfo));
  }, [list]);
  return list;
}

export function useImportedVersions(workspaceId: string | undefined): BibleVersionInfo[] {
  const list = useImportedBibles(workspaceId);
  return useMemo(() => {
    const infos = (list ?? []).map(toVersionInfo);
    // Registrar ya (no solo en el efecto) para que el primer render encuentre los nombres.
    registerImportedVersions(infos);
    return infos;
  }, [list]);
}

export interface SaveBibleInput {
  name: string;
  abbreviation: string;
  lang: Locale;
  license: string;
  format: string;
  books: string[][][];
  verseCount: number;
}

export function encodeBible(input: Pick<SaveBibleInput, "name" | "lang" | "license" | "books">): Uint8Array {
  const data: Omit<BibleData, "id"> = { name: input.name, lang: input.lang, license: input.license, books: input.books };
  return gzipSync(strToU8(JSON.stringify(data)), { level: 9 });
}

export function decodeBible(id: string, bytes: Uint8Array): BibleData {
  const data = JSON.parse(strFromU8(gunzipSync(bytes))) as Omit<BibleData, "id">;
  return { ...data, id };
}

/** Bytes usados por los archivos del espacio en este equipo (aproxima el cupo del servidor). */
export async function usedBytes(workspaceId: string): Promise<number> {
  const rows = await getDB().media.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at).toArray();
  return rows.reduce((n, r) => n + (r.size || 0), 0);
}

export async function saveImportedBible(workspaceId: string, input: SaveBibleInput, quotaMb: number): Promise<MediaRecord> {
  const bytes = encodeBible(input);
  if ((await usedBytes(workspaceId)) + bytes.byteLength > quotaMb * 1024 * 1024) throw new Error("QUOTA");
  const now = new Date().toISOString();
  const meta: ImportedBibleMeta = {
    abbreviation: input.abbreviation.trim().slice(0, 12),
    lang: input.lang,
    license: input.license.trim().slice(0, 200),
    verses: input.verseCount,
    books: input.books.filter((b) => b.length > 0).length,
    format: input.format,
  };
  const record: MediaRecord = {
    id: uid(),
    workspace_id: workspaceId,
    name: input.name.trim().slice(0, 80) || meta.abbreviation,
    type: "bible",
    mime: BIBLE_MIME,
    size: bytes.byteLength,
    blob: new Blob([bytes as BlobPart], { type: BIBLE_MIME }),
    thumb: null,
    has_thumb: false,
    meta: meta as unknown as Record<string, unknown>,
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

export async function renameImportedBible(id: string, name: string, abbreviation: string): Promise<void> {
  const record = await getDB().media.get(id);
  if (!record) return;
  const now = new Date().toISOString();
  await getDB().media.update(id, {
    name: name.trim().slice(0, 80) || record.name,
    meta: { ...(record.meta ?? {}), abbreviation: abbreviation.trim().slice(0, 12) || (record.meta?.abbreviation as string) },
    updated_at: now,
    _dirty: 1,
  });
  emitWrite();
}

/** Lee una Biblia importada desde IndexedDB (y la descarga de la nube si falta). */
export async function loadImportedBible(versionId: string): Promise<BibleData> {
  const mediaId = versionId.slice(IMPORTED_PREFIX.length);
  let record = await getDB().media.get(mediaId);
  if (record && !record.blob && !record.deleted_at) {
    await ensureMediaDownloaded(mediaId, "blob");
    record = await getDB().media.get(mediaId);
  }
  if (!record || record.deleted_at || !record.blob) throw new Error(`No se pudo cargar la versión ${versionId}`);
  registerImportedVersions([toVersionInfo(record)]);
  return decodeBible(versionId, new Uint8Array(await record.blob.arrayBuffer()));
}
