import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { MediahubDB, setDB, getDB } from "@/lib/db/database";
import { insertRecord, newSong, patchRecord, softDelete } from "@/lib/db/repo";
import type { Song } from "@/lib/db/types";
import { applyLocalPatch, fromRemote, mergeByField, toRemote } from "@/lib/sync/merge";

describe("fusión por campo (LWW)", () => {
  const base = { ...newSong("ws"), title: "A", author: "X" };

  it("gana el campo con marca más nueva en cada lado", () => {
    const local = applyLocalPatch({ ...base, field_versions: { title: 100, author: 100 } }, { title: "Local" }, 300);
    const remote = { ...base, title: "Remoto", author: "Remoto autor", field_versions: { title: 200, author: 250 }, _dirty: 0 as const };
    const { merged, localAhead } = mergeByField(local, remote);
    expect(merged.title).toBe("Local"); // 300 > 200
    expect(merged.author).toBe("Remoto autor"); // 250 > 100
    expect(merged.field_versions).toEqual({ title: 300, author: 250 });
    expect(localAhead).toBe(true);
  });

  it("si el remoto está al día, no queda nada pendiente", () => {
    const local = { ...base, field_versions: { title: 100 } };
    const remote = { ...base, title: "Nuevo", field_versions: { title: 100 } };
    expect(mergeByField(local, remote).localAhead).toBe(false);
  });

  it("las marcas son monótonas aunque el reloj retroceda", () => {
    const rec = { ...base, field_versions: { title: 1000 } };
    expect(applyLocalPatch(rec, { title: "B" }, 500).field_versions.title).toBe(1001);
  });

  it("toRemote quita campos locales y fromRemote los restaura limpios", () => {
    const remote = toRemote({ ...base, _dirty: 1, _rev: 3 });
    expect(Object.keys(remote).some((k) => k.startsWith("_"))).toBe(false);
    const back = fromRemote<Song>(remote);
    expect(back._dirty).toBe(0);
  });
});

describe("repositorio local", () => {
  beforeEach(async () => {
    const db = new MediahubDB(`test-${Math.random()}`);
    setDB(db);
  });

  it("guarda al instante, marca _dirty y versiones por campo", async () => {
    const song = newSong("ws", { title: "Inicial" });
    await insertRecord("songs", song);
    await patchRecord<Song>("songs", song.id, { title: "Editado" });
    const saved = (await getDB().songs.get(song.id))!;
    expect(saved.title).toBe("Editado");
    expect(saved._dirty).toBe(1);
    expect(saved._rev).toBe(2);
    expect(saved.field_versions.title).toBeGreaterThan(0);
    expect(await getDB().songs.where({ workspace_id: "ws", _dirty: 1 }).count()).toBe(1);
  });

  it("borrado lógico versionado", async () => {
    const song = newSong("ws");
    await insertRecord("songs", song);
    await softDelete("songs", song.id);
    const saved = (await getDB().songs.get(song.id))!;
    expect(saved.deleted_at).not.toBeNull();
    expect(saved.field_versions.deleted_at).toBeGreaterThan(0);
  });
});
