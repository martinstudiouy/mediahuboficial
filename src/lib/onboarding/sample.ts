/**
 * Culto de ejemplo para que el primer uso no arranque vacío: secciones, una canción de dominio
 * público, un versículo, una rotación de anuncios y un fondo. Se puede borrar como cualquier otro.
 * Ids fijos por espacio y versiones mínimas: si alguien lo borra en otro equipo, la baja gana.
 */
import { getDB } from "@/lib/db/database";
import { emitWrite } from "@/lib/db/repo";
import type { AnnouncementDeck, Service, ServiceItem, Song } from "@/lib/db/types";
import { parseLyricsText } from "@/lib/songs/parse";
import { defaultFolderId, seedLoops } from "@/lib/media/store";
import { demoContentEnabled } from "./demo";

// "Santo, Santo, Santo", traducción de Juan Bautista Cabrera (1837–1916), dominio público.
const LYRICS = `Verso 1
¡Santo! ¡Santo! ¡Santo! Señor omnipotente,
siempre el labio mío loores te dará;
¡Santo! ¡Santo! ¡Santo! Te adoro reverente,
Dios en tres personas, bendita Trinidad.`;

const SEED_VERSION = 1;

function fixedId(workspaceId: string, n: number): string {
  return `${workspaceId.slice(0, 24)}${(0xe000 + n).toString(16).padStart(12, "0")}`;
}

function versions(keys: string[]): Record<string, number> {
  return Object.fromEntries(keys.map((k) => [k, SEED_VERSION]));
}

export interface SampleTexts {
  service: string;
  welcome: string;
  worship: string;
  word: string;
  closing: string;
  thanks: string;
  deck: string;
  deckTitle: string;
  deckBody: string;
}

/** Crea el culto de ejemplo una sola vez por equipo, y solo si el espacio no tiene servicios. */
export async function seedSampleService(workspaceId: string, texts: SampleTexts): Promise<string | null> {
  if (!demoContentEnabled()) return null;
  const db = getDB();
  const flag = `sample-seeded:${workspaceId}`;
  if (await db.meta.get(flag)) return null;
  await db.meta.put({ key: flag, value: true });
  const existing = await db.services.where("workspace_id").equals(workspaceId).filter((s) => !s.deleted_at).count();
  if (existing > 0) return null;
  await seedLoops(workspaceId, { force: true });

  const songId = fixedId(workspaceId, 1);
  const serviceId = fixedId(workspaceId, 2);
  const deckId = fixedId(workspaceId, 3);
  const aurora = `${workspaceId.slice(0, 24)}${(0xa000).toString(16).padStart(12, "0")}`;
  const meta = { deleted_at: null, server_updated_at: null, _dirty: 1 as const, _rev: 1, _syncError: null };
  const parsed = parseLyricsText(LYRICS, "es");

  const song: Song = {
    id: songId,
    workspace_id: workspaceId,
    title: "Santo, Santo, Santo",
    author: "Reginald Heber · trad. Juan B. Cabrera",
    key: "D",
    bpm: null,
    ccli: "",
    tags: ["himno"],
    sections: parsed.sections,
    arrangements: parsed.arrangements,
    notes: "",
    field_versions: versions(["title", "author", "key", "bpm", "ccli", "tags", "sections", "arrangements", "notes", "deleted_at"]),
    ...meta,
  };

  const now = "2000-01-01T00:00:00.000Z";
  const deck: AnnouncementDeck = {
    id: deckId,
    workspace_id: workspaceId,
    name: texts.deck,
    interval_sec: 8,
    slides: [{ id: `${deckId}:1`, title: texts.deckTitle, body: texts.deckBody, media_id: null, layout: "text", background: null }],
    folder_id: defaultFolderId(workspaceId, "announcements"),
    created_at: now,
    updated_at: now,
    _dirty: 1,
  };

  const item = (n: number) => `${serviceId}-i${n}`;
  const items: ServiceItem[] = [
    { id: item(1), kind: "header", title: texts.welcome, color: "#30d158", duration_sec: 0 },
    { id: item(2), kind: "deck", deck_id: deckId, name: texts.deck, duration_sec: 300 },
    { id: item(3), kind: "header", title: texts.worship, color: "#ff375f", duration_sec: 0 },
    { id: item(4), kind: "media", source: "loop", ref_id: aurora, name: "Aurora", duration_sec: 15 },
    { id: item(5), kind: "song", song_id: songId, arrangement_id: parsed.arrangements[0]?.id ?? null, duration_sec: 300 },
    { id: item(6), kind: "header", title: texts.word, color: "#0a84ff", duration_sec: 0 },
    { id: item(7), kind: "scripture", reference: "Juan 3:16-17", version_id: "rv1909", duration_sec: 120 },
    { id: item(8), kind: "header", title: texts.closing, color: "#bf5af2", duration_sec: 0 },
    { id: item(9), kind: "title", title: texts.thanks, subtitle: "", duration_sec: 60 },
  ];
  const start = new Date();
  start.setDate(start.getDate() + ((7 - start.getDay()) % 7 || 7)); // próximo domingo
  start.setHours(10, 0, 0, 0);
  const service: Service = {
    id: serviceId,
    workspace_id: workspaceId,
    title: texts.service,
    starts_at: start.toISOString(),
    items,
    notes: "",
    field_versions: versions(["title", "starts_at", "items", "notes", "deleted_at"]),
    ...meta,
  };

  await db.transaction("rw", [db.songs, db.services, db.decks], async () => {
    if (!(await db.songs.get(songId))) await db.songs.put(song);
    if (!(await db.decks.get(deckId))) await db.decks.put(deck);
    if (!(await db.services.get(serviceId))) await db.services.put(service);
  });
  emitWrite();
  return serviceId;
}
