/**
 * Arrastrar desde la biblioteca: canciones, pasajes, archivos, loops y rotaciones de anuncios
 * se sueltan en el servicio (los agrega) o en una carpeta (los mueve).
 */
import type { DragEvent } from "react";
import type { ServiceItem } from "@/lib/db/types";
import { uid } from "@/lib/utils";

export const DRAG_MIME = "application/x-mediahub-item";

export type DragPayload =
  | { type: "song"; id: string; arrangement_id: string | null }
  | { type: "scripture"; reference: string; version_id: string }
  | { type: "file"; id: string; name: string }
  | { type: "loop"; id: string; name: string }
  | { type: "deck"; id: string; name: string };

export function startDrag(e: DragEvent, payload: DragPayload): void {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = "copyMove";
}

export function isLibraryDrag(e: DragEvent): boolean {
  return Array.from(e.dataTransfer.types).includes(DRAG_MIME);
}

export function readDrag(e: DragEvent): DragPayload | null {
  try {
    const raw = e.dataTransfer.getData(DRAG_MIME);
    return raw ? (JSON.parse(raw) as DragPayload) : null;
  } catch {
    return null;
  }
}

/** Convierte lo arrastrado en un ítem del servicio. */
export function payloadToItem(p: DragPayload): ServiceItem {
  switch (p.type) {
    case "song":
      return { id: uid(), kind: "song", song_id: p.id, arrangement_id: p.arrangement_id, duration_sec: 300 };
    case "scripture":
      return { id: uid(), kind: "scripture", reference: p.reference, version_id: p.version_id, duration_sec: 120 };
    case "file":
      return { id: uid(), kind: "media", source: "file", ref_id: p.id, name: p.name, duration_sec: 30 };
    case "loop":
      return { id: uid(), kind: "media", source: "loop", ref_id: p.id, name: p.name, duration_sec: 30 };
    case "deck":
      return { id: uid(), kind: "deck", deck_id: p.id, name: p.name, duration_sec: 300 };
  }
}
