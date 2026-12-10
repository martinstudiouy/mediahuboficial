import Dexie, { type EntityTable } from "dexie";
import type { MetaRecord, Service, Song, WorkspaceRecord } from "./types";

export class MediahubDB extends Dexie {
  songs!: EntityTable<Song, "id">;
  services!: EntityTable<Service, "id">;
  workspaces!: EntityTable<WorkspaceRecord, "id">;
  meta!: EntityTable<MetaRecord, "key">;

  constructor(name = "mediahub") {
    super(name);
    this.version(1).stores({
      songs: "id, workspace_id, _dirty, title",
      services: "id, workspace_id, _dirty, starts_at",
      workspaces: "id",
      meta: "key",
    });
  }
}

let instance: MediahubDB | null = null;

/** Una base por navegador. En pruebas se puede inyectar otra con `setDB`. */
export function getDB(): MediahubDB {
  if (!instance) instance = new MediahubDB();
  return instance;
}

export function setDB(db: MediahubDB): void {
  instance = db;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await getDB().meta.get(key);
  return row?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDB().meta.put({ key, value });
}
