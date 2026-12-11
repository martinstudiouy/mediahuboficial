"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { Slide } from "@/lib/live/types";
import { itemToSlides } from "@/lib/services/slides";
import { getDB, setMeta } from "./database";
import type { Service, ServiceItem, Song } from "./types";

const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

export function useSongs(workspaceId: string | undefined): Song[] | undefined {
  return useLiveQuery(
    async () => {
      if (!workspaceId) return [];
      const rows = await getDB().songs.where("workspace_id").equals(workspaceId).toArray();
      return rows.filter((s) => !s.deleted_at).sort(byTitle);
    },
    [workspaceId],
  );
}

export function useSong(id: string | null | undefined): Song | undefined {
  return useLiveQuery(async () => (id ? getDB().songs.get(id) : undefined), [id]);
}

export function useServices(workspaceId: string | undefined): Service[] | undefined {
  return useLiveQuery(
    async () => {
      if (!workspaceId) return [];
      const rows = await getDB().services.where("workspace_id").equals(workspaceId).toArray();
      return rows
        .filter((s) => !s.deleted_at)
        .sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""));
    },
    [workspaceId],
  );
}

export function useService(id: string | null | undefined): Service | undefined {
  return useLiveQuery(async () => (id ? getDB().services.get(id) : undefined), [id]);
}

export interface WorkspacePrefs {
  linesPerSlide: number;
  bibleVersion: string;
}

const DEFAULT_PREFS: WorkspacePrefs = { linesPerSlide: 2, bibleVersion: "rv1909" };

/** Preferencias de presentación por espacio, guardadas en este equipo. */
export function usePrefs(workspaceId: string | undefined): [WorkspacePrefs, (patch: Partial<WorkspacePrefs>) => void] {
  const key = `prefs:${workspaceId ?? "none"}`;
  const stored = useLiveQuery(async () => (await getDB().meta.get(key))?.value as Partial<WorkspacePrefs> | undefined, [key]);
  const prefs = useMemo(() => ({ ...DEFAULT_PREFS, ...(stored ?? {}) }), [stored]);
  const update = (patch: Partial<WorkspacePrefs>) => void setMeta(key, { ...prefs, ...patch });
  return [prefs, update];
}

/** Diapositivas de un ítem del servicio (las de Biblia cargan la versión de forma asíncrona). */
export function useItemSlides(item: ServiceItem | null | undefined, songs: Song[] | undefined, maxLines: number, ccliLicense = ""): Slide[] {
  const { locale } = useI18n();
  const [result, setResult] = useState<{ key: string; slides: Slide[] }>({ key: "", slides: [] });
  const songMap = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  const song = item?.kind === "song" ? songMap.get(item.song_id) : undefined;
  const key = item ? `${item.id}:${maxLines}:${locale}:${ccliLicense}` : "";

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    void itemToSlides(item, songMap, { maxLines, locale, ccliLicense }).then((s) => {
      if (!cancelled) setResult({ key: `${item.id}:${maxLines}:${locale}:${ccliLicense}`, slides: s });
    });
    return () => {
      cancelled = true;
    };
    // `song` cambia cuando se edita la letra: recalcula.
  }, [item, song, songMap, maxLines, locale, ccliLicense]);

  return item && result.key === key ? result.slides : EMPTY_SLIDES;
}

const EMPTY_SLIDES: Slide[] = [];
