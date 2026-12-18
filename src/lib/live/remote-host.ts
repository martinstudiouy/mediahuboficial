"use client";

/**
 * La cabina como "servidor" del control remoto: el celular no tiene la biblioteca, así que
 * le pide a la cabina el servicio, las canciones, las Biblias y los fondos, y las diapositivas
 * de lo que quiere proyectar. Todo viaja por el mismo canal en vivo del espacio.
 */
import { loadBible } from "@/lib/bible/data";
import { itemToSlides, scriptureToSlides, type SlideOptions } from "@/lib/services/slides";
import type { Service, ServiceItem, Song } from "@/lib/db/types";
import type { RemoteSlides, RemoteTarget } from "./types";

export function targetKey(target: RemoteTarget): string {
  if (target.kind === "item") return target.itemId;
  if (target.kind === "song") return `song:${target.songId}`;
  return `bible:${target.versionId}:${target.reference}`;
}

/** Diapositivas de un ítem del servicio, una canción o un pasaje (mismas que en la cabina). */
export async function targetSlides(
  target: RemoteTarget,
  ctx: { service: Service | null; songs: Map<string, Song>; opts: SlideOptions; label: (item: ServiceItem) => string },
): Promise<RemoteSlides | null> {
  const key = targetKey(target);
  if (target.kind === "item") {
    const item = ctx.service?.items.find((i) => i.id === target.itemId);
    if (!item || item.kind === "header") return null;
    return { key, title: ctx.label(item), slides: await itemToSlides(item, ctx.songs, ctx.opts) };
  }
  if (target.kind === "song") {
    const song = ctx.songs.get(target.songId);
    if (!song || song.deleted_at) return null;
    const item: ServiceItem = { id: key, kind: "song", song_id: song.id, arrangement_id: song.arrangements[0]?.id ?? null, duration_sec: 0 };
    return { key, title: song.title, slides: await itemToSlides(item, ctx.songs, ctx.opts) };
  }
  const slides = await scriptureToSlides(target.reference, target.versionId, ctx.opts, key);
  return { key, title: slides[0]?.footer ?? target.reference, slides };
}

/** Cantidad de versículos por capítulo de cada libro, para el selector del celular. */
export async function bibleShape(versionId: string): Promise<number[][]> {
  const bible = await loadBible(versionId);
  return bible.books.map((chapters) => (chapters ?? []).map((verses) => verses?.length ?? 0));
}
