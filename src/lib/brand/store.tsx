"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo } from "react";
import { getDB } from "@/lib/db/database";
import type { BrandKitRecord } from "@/lib/db/types";
import { emitWrite } from "@/lib/db/repo";
import { useMediaUrl } from "@/lib/media/store";
import { DEFAULT_KIT, fontStack, googleFontsHref, normalizeKit, type BrandKitData, type FontRef } from "./kit";

/** Kit de marca del espacio (o el de fábrica si todavía no se editó). */
export function useBrandKit(workspaceId: string | undefined): BrandKitData {
  const record = useLiveQuery(async () => (workspaceId ? getDB().brand.get(workspaceId) : undefined), [workspaceId]);
  return useMemo(() => (record && !record.deleted_at ? normalizeKit(record) : DEFAULT_KIT), [record]);
}

/** Guarda el kit completo (gana la versión más nueva entre equipos). */
export async function saveBrandKit(workspaceId: string, data: BrandKitData): Promise<void> {
  const db = getDB();
  const now = new Date().toISOString();
  const existing = await db.brand.get(workspaceId);
  const clean = normalizeKit(data);
  const record: BrandKitRecord = {
    ...clean,
    id: workspaceId,
    workspace_id: workspaceId,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    deleted_at: null,
    _dirty: 1,
  };
  await db.brand.put(record);
  emitWrite();
}

/** Carga las tipografías del kit: Google Fonts por CSS y las subidas por @font-face. */
export function BrandFonts({ brand }: { brand: BrandKitData }) {
  const { heading, body } = brand.fonts;
  const href = googleFontsHref([heading, body]);
  useEffect(() => {
    if (!href) return;
    const id = `mh-gf-${href.length}-${href.slice(-40)}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    // CORS: así el Service Worker puede guardar la hoja y las fuentes para usar sin conexión.
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }, [href]);
  return (
    <>
      {heading.source === "file" ? <FileFont font={heading} /> : null}
      {body.source === "file" && body.media_id !== heading.media_id ? <FileFont font={body} /> : null}
    </>
  );
}

function FileFont({ font }: { font: FontRef }) {
  const url = useMediaUrl(font.media_id ?? null);
  if (!url) return null;
  const family = fontStack(font).split(",")[0];
  return <style>{`@font-face{font-family:${family};src:url(${url});font-weight:100 900;font-display:swap;}`}</style>;
}
