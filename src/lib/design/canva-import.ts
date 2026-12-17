"use client";

/**
 * Importar diseños exportados desde Canva (o cualquier editor): PNG/JPG/WebP, PDF
 * (una diapositiva por página) y MP4/WebM. Cada archivo queda en la biblioteca de
 * medios y se arma una diapositiva de anuncio con ese archivo de fondo, lista para
 * sumarle texto encima en el lienzo libre.
 */
import type { AnnouncementSlide, MediaRecord } from "@/lib/db/types";
import { addMediaFile } from "@/lib/media/store";
import { uid } from "@/lib/utils";

export const IMPORT_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf,video/mp4,video/webm,.pdf";

/** Lado más largo de cada página renderizada (alcanza para 1080p y 4K liviano). */
const PDF_LONG_SIDE = 2560;
const MAX_PDF_PAGES = 60;

export interface ImportProgress {
  done: number;
  total: number;
  file: string;
}

export function isPdf(f: File): boolean {
  return f.type === "application/pdf" || /\.pdf$/i.test(f.name);
}

function slideFor(rec: MediaRecord): AnnouncementSlide {
  return {
    id: uid(),
    title: rec.name,
    body: "",
    media_id: null,
    layout: "text",
    background: { kind: "media", id: rec.id, name: rec.name, mediaType: rec.type === "video" ? "video" : "image" },
    design: [],
  };
}

type PdfJs = typeof import("pdfjs-dist");
let pdfjs: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  pdfjs ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    return m;
  });
  return pdfjs;
}

/** Cada página del PDF como PNG. */
export async function pdfToImages(file: File, onPage?: (page: number, total: number) => void): Promise<File[]> {
  const lib = await loadPdfJs();
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const total = Math.min(doc.numPages, MAX_PDF_PAGES);
  const base = file.name.replace(/\.pdf$/i, "");
  const out: File[] = [];
  try {
    for (let i = 1; i <= total; i++) {
      onPage?.(i, total);
      const page = await doc.getPage(i);
      const v1 = page.getViewport({ scale: 1 });
      const scale = PDF_LONG_SIDE / Math.max(v1.width, v1.height);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      page.cleanup();
      if (blob) out.push(new File([blob], `${base} ${String(i).padStart(2, "0")}.png`, { type: "image/png" }));
    }
  } finally {
    await task.destroy();
  }
  return out;
}

/** Importa los archivos y devuelve las diapositivas nuevas (en orden). */
export async function importDesignFiles(workspaceId: string, files: File[], onProgress?: (p: ImportProgress) => void): Promise<{ slides: AnnouncementSlide[]; failed: string[] }> {
  const slides: AnnouncementSlide[] = [];
  const failed: string[] = [];
  let done = 0;
  const total = files.length;
  for (const f of files) {
    onProgress?.({ done, total, file: f.name });
    try {
      if (isPdf(f)) {
        const pages = await pdfToImages(f, (page, n) => onProgress?.({ done, total, file: `${f.name} · ${page}/${n}` }));
        for (const p of pages) slides.push(slideFor(await addMediaFile(workspaceId, p)));
      } else {
        slides.push(slideFor(await addMediaFile(workspaceId, f)));
      }
    } catch {
      failed.push(f.name);
    }
    done++;
  }
  onProgress?.({ done, total, file: "" });
  return { slides, failed };
}
