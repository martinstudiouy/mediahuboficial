import { drawLoopFrame, type LoopConfig } from "./presets";

export function canExportVideo(): boolean {
  return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
}

function pickMime(): string {
  const options = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

/**
 * Graba un ciclo completo del loop (en tiempo real) a 1080p y devuelve el video.
 * Como el primer y el último cuadro coinciden, el archivo se repite sin salto en
 * cualquier software de proyección.
 */
export async function exportLoopVideo(config: LoopConfig, onProgress: (pct: number) => void, size = { w: 1920, h: 1080 }): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext("2d")!;
  drawLoopFrame(ctx, size.w, size.h, 0, config);
  const stream = canvas.captureStream(30);
  const mimeType = pickMime();
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
  });
  const durationMs = config.period * 1000;
  recorder.start(500);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      drawLoopFrame(ctx, size.w, size.h, Math.min(elapsed / durationMs, 1), config);
      onProgress(Math.min(99, Math.round((elapsed / durationMs) * 100)));
      if (elapsed >= durationMs) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  onProgress(100);
  return done;
}
