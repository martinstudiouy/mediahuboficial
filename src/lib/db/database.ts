import Dexie, { type EntityTable } from "dexie";
import type { AnnouncementDeck, BrandKitRecord, DesignTemplateRecord, FolderRecord, LoopRecord, MediaRecord, MetaRecord, Service, Song, WorkspaceRecord } from "./types";

export class MediahubDB extends Dexie {
  songs!: EntityTable<Song, "id">;
  services!: EntityTable<Service, "id">;
  workspaces!: EntityTable<WorkspaceRecord, "id">;
  meta!: EntityTable<MetaRecord, "key">;
  media!: EntityTable<MediaRecord, "id">;
  loops!: EntityTable<LoopRecord, "id">;
  decks!: EntityTable<AnnouncementDeck, "id">;
  folders!: EntityTable<FolderRecord, "id">;
  brand!: EntityTable<BrandKitRecord, "id">;
  templates!: EntityTable<DesignTemplateRecord, "id">;

  constructor(name = "mediahub") {
    super(name);
    this.version(1).stores({
      songs: "id, workspace_id, _dirty, title",
      services: "id, workspace_id, _dirty, starts_at",
      workspaces: "id",
      meta: "key",
    });
    // v2: medios, loops y anuncios (solo en este equipo).
    this.version(2).stores({
      media: "id, workspace_id, created_at",
      loops: "id, workspace_id, updated_at",
      decks: "id, workspace_id, updated_at",
    });
    // v3: la biblioteca se sincroniza con la nube. Lo ya guardado queda pendiente de subir,
    // salvo los loops de ejemplo, que se recrean con ids fijos para no duplicarse entre equipos.
    this.version(3)
      .stores({
        media: "id, workspace_id, created_at, _dirty",
        loops: "id, workspace_id, updated_at, _dirty",
        decks: "id, workspace_id, updated_at, _dirty",
      })
      .upgrade(async (tx) => {
        await tx.table("media").toCollection().modify((m) => {
          m._dirty = 1;
          m._needsUpload = 1;
          m.has_thumb = Boolean(m.thumb);
          m.updated_at = m.updated_at ?? m.created_at;
        });
        await tx.table("decks").toCollection().modify({ _dirty: 1 });
        const seeds = new Set(["Aurora", "Luces cálidas", "Olas", "Rayos", "Polvo de luz"]);
        const loops = await tx.table("loops").toArray();
        for (const l of loops) {
          if (seeds.has(l.name) && l.created_at === l.updated_at) await tx.table("loops").delete(l.id);
          else await tx.table("loops").update(l.id, { _dirty: 1 });
        }
        const metas = await tx.table("meta").toArray();
        for (const m of metas) if (String(m.key).startsWith("loops-seeded:")) await tx.table("meta").delete(m.key);
      });
    // v4: carpetas de la biblioteca.
    this.version(4).stores({ folders: "id, workspace_id, _dirty" });
    this.version(5).stores({ brand: "id, workspace_id, _dirty" });
    // v6: plantillas de diseño y tercios inferiores guardados (fase 3).
    this.version(6).stores({ templates: "id, workspace_id, _dirty, kind" });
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
