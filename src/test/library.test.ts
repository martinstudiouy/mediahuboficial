import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { MediahubDB, getDB, setDB } from "@/lib/db/database";
import type { MediaRecord } from "@/lib/db/types";
import { createDeck, deleteDeck, deleteLoop, saveLoop, seedLoops } from "@/lib/media/store";
import { DEFAULT_LOOP } from "@/lib/loops/presets";
import { countLibraryPending, mergeRemoteRow, toRemoteRow } from "@/lib/sync/library";

const WS = "12345678-1234-1234-1234-123456789abc";

describe("biblioteca en la nube", () => {
  beforeEach(async () => {
    const db = new MediahubDB(`lib-${Math.random()}`);
    setDB(db);
    await db.open();
  });

  it("solo manda columnas del servidor", () => {
    const row = toRemoteRow("media", { id: "a", workspace_id: WS, name: "x", type: "image", blob: new Blob(), thumb: null, _dirty: 1, updated_at: "t" });
    expect(Object.keys(row).sort()).toEqual(["id", "name", "type", "updated_at", "workspace_id"]);
  });

  it("lo local más nuevo y pendiente gana; si no, gana el servidor", () => {
    const local = { id: "a", workspace_id: WS, name: "Local", updated_at: "2026-01-02T00:00:00Z", _dirty: 1 as const };
    expect(mergeRemoteRow("loops", local, { ...local, name: "Viejo", updated_at: "2026-01-01T00:00:00+00:00" })).toBeNull();
    // Misma versión todavía sin confirmar (p. ej. archivo que falló al subir): sigue pendiente.
    expect(mergeRemoteRow("loops", local, { ...local, updated_at: "2026-01-02T00:00:00+00:00" })).toBeNull();
    const merged = mergeRemoteRow("loops", local, { ...local, name: "Nuevo", updated_at: "2026-01-03T00:00:00+00:00" });
    expect(merged?.name).toBe("Nuevo");
    expect(merged?._dirty).toBe(0);
  });

  it("conserva el archivo descargado y lo suelta al borrarse", () => {
    const blob = new Blob(["x"]);
    const local = { id: "m", workspace_id: WS, name: "f", updated_at: "2026-01-01T00:00:00Z", blob, thumb: null } as unknown as MediaRecord;
    const kept = mergeRemoteRow("media", local as never, { id: "m", workspace_id: WS, name: "renombrado", updated_at: "2026-01-02T00:00:00Z", uploaded: true }) as unknown as MediaRecord;
    expect(kept.blob).toBe(blob);
    const gone = mergeRemoteRow("media", local as never, { id: "m", workspace_id: WS, updated_at: "2026-01-03T00:00:00Z", deleted_at: "2026-01-03T00:00:00Z" }) as unknown as MediaRecord;
    expect(gone.blob).toBeNull();
  });

  it("las escrituras quedan pendientes y las bajas son lógicas", async () => {
    const loop = await saveLoop(WS, "Mío", DEFAULT_LOOP);
    const deck = await createDeck(WS, "Avisos");
    expect(await countLibraryPending(WS)).toBe(2);
    await deleteLoop(loop.id);
    await deleteDeck(deck.id);
    expect((await getDB().loops.get(loop.id))?.deleted_at).toBeTruthy();
    expect((await getDB().decks.get(deck.id))?.deleted_at).toBeTruthy();
  });

  it("los loops de ejemplo tienen ids fijos por espacio", async () => {
    await seedLoops(WS, { force: true });
    const ids = (await getDB().loops.toArray()).map((l) => l.id).sort();
    expect(ids).toHaveLength(5);
    expect(ids[0]).toMatch(/^12345678-1234-1234-1234-[0-9a-f]{12}$/);
    await getDB().meta.clear();
    await seedLoops(WS, { force: true });
    expect(await getDB().loops.count()).toBe(5);
  });
});
