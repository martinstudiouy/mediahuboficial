/**
 * Repositorio local: toda escritura de la UI pasa por aquí. Guarda en IndexedDB al
 * instante, marca versiones por campo y avisa al motor de sincronización.
 */
import { getDB } from "./database";
import type { Service, Song, SyncRecord, SyncTable } from "./types";
import { applyLocalPatch } from "@/lib/sync/merge";
import { uid } from "@/lib/utils";

type Listener = () => void;
const writeListeners = new Set<Listener>();

export function onLocalWrite(listener: Listener): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

export function emitWrite(): void {
  for (const l of writeListeners) l();
}

function table(name: SyncTable) {
  const db = getDB();
  return name === "songs" ? db.songs : db.services;
}

const baseMeta = () => ({
  field_versions: {},
  deleted_at: null,
  server_updated_at: null,
  _dirty: 1 as const,
  _rev: 1,
  _syncError: null,
});

export function newSong(workspaceId: string, partial: Partial<Song> = {}): Song {
  const now = Date.now();
  const song: Song = {
    id: uid(),
    workspace_id: workspaceId,
    title: "",
    author: "",
    key: "",
    bpm: null,
    ccli: "",
    tags: [],
    sections: [],
    arrangements: [],
    notes: "",
    ...baseMeta(),
    ...partial,
  };
  // En un alta, todos los campos nacen con versión.
  const versions: Record<string, number> = {};
  for (const key of ["title", "author", "key", "bpm", "ccli", "tags", "sections", "arrangements", "notes", "style", "deleted_at"]) {
    versions[key] = now;
  }
  song.field_versions = versions;
  return song;
}

export function newService(workspaceId: string, partial: Partial<Service> = {}): Service {
  const now = Date.now();
  const service: Service = {
    id: uid(),
    workspace_id: workspaceId,
    title: "",
    starts_at: null,
    items: [],
    notes: "",
    ...baseMeta(),
    ...partial,
  };
  const versions: Record<string, number> = {};
  for (const key of ["title", "starts_at", "items", "notes", "deleted_at"]) versions[key] = now;
  service.field_versions = versions;
  return service;
}

export async function insertRecord(name: SyncTable, record: SyncRecord): Promise<void> {
  await table(name).put(record as never);
  emitWrite();
}

export async function patchRecord<T extends SyncRecord>(name: SyncTable, id: string, patch: Partial<T>): Promise<void> {
  const db = getDB();
  await db.transaction("rw", table(name), async () => {
    const current = (await table(name).get(id)) as T | undefined;
    if (!current) return;
    await table(name).put(applyLocalPatch(current, patch) as never);
  });
  emitWrite();
}

/** Cambia un registro a partir de su versión guardada (no pisa cambios hechos entre renders). */
export async function mutateRecord<T extends SyncRecord>(name: SyncTable, id: string, change: (current: T) => Partial<T>): Promise<void> {
  const db = getDB();
  await db.transaction("rw", table(name), async () => {
    const current = (await table(name).get(id)) as T | undefined;
    if (!current) return;
    await table(name).put(applyLocalPatch(current, change(current)) as never);
  });
  emitWrite();
}

export async function softDelete(name: SyncTable, id: string): Promise<void> {
  await patchRecord(name, id, { deleted_at: new Date().toISOString() });
}

export async function restore(name: SyncTable, id: string): Promise<void> {
  await patchRecord(name, id, { deleted_at: null });
}
