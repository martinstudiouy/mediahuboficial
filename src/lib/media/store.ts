"use client";

/**
 * Biblioteca de medios local: archivos de imagen/video, loops generativos y
 * anuncios. Todo en IndexedDB de este equipo, disponible sin conexión.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { getDB } from "@/lib/db/database";
import type { AnnouncementDeck, AnnouncementSlide, LoopRecord, MediaRecord } from "@/lib/db/types";
import { DEFAULT_LOOP, type LoopConfig } from "@/lib/loops/presets";
import { uid } from "@/lib/utils";

export const MAX_MEDIA_BYTES = 300 * 1024 * 1024;

export function useMediaList(workspaceId: string | undefined): MediaRecord[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? (await getDB().media.where("workspace_id").equals(workspaceId).toArray()).sort((a, b) => b.created_at.localeCompare(a.created_at)) : []),
    [workspaceId],
  );
}

export function useLoops(workspaceId: string | undefined): LoopRecord[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? (await getDB().loops.where("workspace_id").equals(workspaceId).toArray()).sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : []),
    [workspaceId],
  );
}

export function useDecks(workspaceId: string | undefined): AnnouncementDeck[] | undefined {
  return useLiveQuery(
    async () => (workspaceId ? (await getDB().decks.where("workspace_id").equals(workspaceId).toArray()).sort((a, b) => a.name.localeCompare(b.name)) : []),
    [workspaceId],
  );
}

/** URL de objeto para un archivo de la biblioteca; se libera al desmontar. */
export function useMediaUrl(id: string | null | undefined, which: "blob" | "thumb" = "blob"): string | null {
  const record = useLiveQuery(async () => (id ? getDB().media.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string | null>(null);
  const blob = record ? (which === "thumb" ? (record.thumb ?? record.blob) : record.blob) : null;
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

export async function addMediaFile(workspaceId: string, file: File): Promise<MediaRecord> {
  const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
  if (!type) throw new Error("UNSUPPORTED");
  if (file.size > MAX_MEDIA_BYTES) throw new Error("TOO_BIG");
  const record: MediaRecord = {
    id: uid(),
    workspace_id: workspaceId,
    name: file.name.replace(/\.[^.]+$/, ""),
    type,
    mime: file.type,
    size: file.size,
    blob: file,
    thumb: await makeThumb(file, type),
    created_at: new Date().toISOString(),
  };
  await getDB().media.put(record);
  return record;
}

export async function deleteMedia(id: string): Promise<void> {
  await getDB().media.delete(id);
}

export async function saveLoop(workspaceId: string, name: string, config: LoopConfig, id?: string): Promise<LoopRecord> {
  const now = new Date().toISOString();
  const existing = id ? await getDB().loops.get(id) : undefined;
  const record: LoopRecord = {
    id: existing?.id ?? uid(),
    workspace_id: workspaceId,
    name,
    config,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  await getDB().loops.put(record);
  return record;
}

export async function deleteLoop(id: string): Promise<void> {
  await getDB().loops.delete(id);
}

/** Loops de ejemplo para que la bandeja no arranque vacía. */
export async function seedLoops(workspaceId: string): Promise<void> {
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
  for (const [name, patch] of samples) await saveLoop(workspaceId, name, { ...DEFAULT_LOOP, ...patch, seed: Math.floor(Math.random() * 1e6) });
}

export function newAnnouncementSlide(): AnnouncementSlide {
  return { id: uid(), title: "", body: "", media_id: null, layout: "text", background: null };
}

export async function createDeck(workspaceId: string, name: string): Promise<AnnouncementDeck> {
  const now = new Date().toISOString();
  const deck: AnnouncementDeck = {
    id: uid(),
    workspace_id: workspaceId,
    name,
    interval_sec: 8,
    slides: [newAnnouncementSlide()],
    created_at: now,
    updated_at: now,
  };
  await getDB().decks.put(deck);
  return deck;
}

export async function updateDeck(id: string, patch: Partial<AnnouncementDeck>): Promise<void> {
  await getDB().decks.update(id, { ...patch, updated_at: new Date().toISOString() });
}

export async function deleteDeck(id: string): Promise<void> {
  await getDB().decks.delete(id);
}

export function deckToSlides(deck: AnnouncementDeck) {
  return deck.slides.map((s, i) => ({
    id: `${deck.id}:${s.id}`,
    kind: "announcement" as const,
    lines: s.title ? [s.title] : [],
    subtitle: s.body || undefined,
    label: s.title || `${deck.name} ${i + 1}`,
    group: "announcement" as const,
    mediaId: s.media_id ?? undefined,
    background: s.background,
    layout: s.layout,
  }));
}
