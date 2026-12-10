import { isCinematic, normalizeLoop } from "./cine";
import { CineRenderer } from "./gl-renderer";
import { drawLoopFrame, type LoopConfig } from "./presets";

export interface ExportOptions {
  width: number;
  height: number;
  fps: 30 | 60;
}

export interface ExportResult {
  blob: Blob;
  ext: "mp4" | "webm";
}

export const EXPORT_SIZES = {
  "1080p": { width: 1920, height: 1080 },
  "4k": { width: 3840, height: 2160 },
} as const;

export function canExportVideo(): boolean {
  return typeof VideoEncoder !== "undefined" || (typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype);
}

/** Dibujante de cuadros por fase: WebGL2 dedicado para los cinematográficos, Canvas 2D para el resto. */
function frameRenderer(config: LoopConfig, w: number, h: number): { canvas: HTMLCanvasElement; draw: (phase: number) => void; dispose: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = normalizeLoop(config);
  if (isCinematic(c)) {
    const gl = CineRenderer.create(canvas, false);
    if (gl) return { canvas, draw: (phase) => gl.render(c, phase, w, h), dispose: () => gl.dispose() };
    // Sin WebGL2 se usa el estilo 2D parecido, en un canvas nuevo (este ya tiene contexto webgl2 intentado).
    const fallback = document.createElement("canvas");
    fallback.width = w;
    fallback.height = h;
    const ctx = fallback.getContext("2d")!;
    return { canvas: fallback, draw: (phase) => drawLoopFrame(ctx, w, h, phase, c), dispose: () => {} };
  }
  const ctx = canvas.getContext("2d")!;
  return { canvas, draw: (phase) => drawLoopFrame(ctx, w, h, phase, c), dispose: () => {} };
}

/**
 * Exporta exactamente un ciclo, cuadro por cuadro (no en tiempo real): MP4 H.264
 * con WebCodecs si el navegador puede, si no WebM VP9, y como último recurso
 * MediaRecorder. El cuadro final no se repite, así el archivo cierra sin salto
 * en VLC, en /present o en cualquier software de proyección.
 */
export async function exportLoop(config: LoopConfig, opts: ExportOptions, onProgress: (pct: number) => void, signal?: AbortSignal): Promise<ExportResult> {
  const { width, height, fps } = opts;
  const frames = Math.round(normalizeLoop(config).period * fps);
  if (typeof VideoEncoder !== "undefined") {
    const mb = await import("mediabunny");
    const bitrate = Math.round((width * height * fps) / (1920 * 1080 * 30) * 14_000_000);
    const opt = { width, height, frameRate: fps, bitrate };
    const codec = (await mb.canEncodeVideo("avc", opt)) ? "avc" : (await mb.canEncodeVideo("vp9", opt)) ? "vp9" : null;
    if (codec) {
      const ext = codec === "avc" ? "mp4" : "webm";
      const target = new mb.BufferTarget();
      const output = new mb.Output({ format: ext === "mp4" ? new mb.Mp4OutputFormat({ fastStart: "in-memory" }) : new mb.WebMOutputFormat(), target });
      const r = frameRenderer(config, width, height);
      try {
        const source = new mb.CanvasSource(r.canvas, { codec, bitrate, keyFrameInterval: 2 });
        output.addVideoTrack(source, { frameRate: fps });
        await output.start();
        for (let i = 0; i < frames; i++) {
          if (signal?.aborted) {
            await output.cancel();
            throw new DOMException("Cancelado", "AbortError");
          }
          r.draw(i / frames);
          await source.add(i / fps, 1 / fps);
          if (i % 10 === 0) onProgress(Math.min(99, Math.round((i / frames) * 100)));
        }
        await output.finalize();
      } finally {
        r.dispose();
      }
      onProgress(100);
      return { blob: new Blob([target.buffer!], { type: ext === "mp4" ? "video/mp4" : "video/webm" }), ext };
    }
  }
  return recordRealtime(config, opts, onProgress);
}

/** Respaldo para navegadores sin WebCodecs: graba en tiempo real con MediaRecorder. */
async function recordRealtime(config: LoopConfig, { width, height, fps }: ExportOptions, onProgress: (pct: number) => void): Promise<ExportResult> {
  const r = frameRenderer(config, width, height);
  r.draw(0);
  const stream = r.canvas.captureStream(fps);
  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
  });
  const durationMs = normalizeLoop(config).period * 1000;
  recorder.start(500);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      r.draw(Math.min(elapsed / durationMs, 1));
      onProgress(Math.min(99, Math.round((elapsed / durationMs) * 100)));
      if (elapsed >= durationMs) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  r.dispose();
  onProgress(100);
  const blob = await done;
  return { blob, ext: blob.type.includes("mp4") ? "mp4" : "webm" };
}
