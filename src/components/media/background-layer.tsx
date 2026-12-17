"use client";

import type { Background, OverlayLayer } from "@/lib/live/types";
import { reportVideoGone, reportVideoProgress, onVideoCommand } from "@/lib/live/video-progress";
import { useEffect, useRef } from "react";
import { useMediaUrl } from "@/lib/media/store";
import { reportAudioBlocked, useUnlockTick, useVideoAudio } from "@/lib/live/video-audio";
import { LoopCanvas } from "./loop-canvas";

/** Capa de fondo de la diapositiva: loop generativo, imagen/video local o color. */
export function BackgroundLayer({ background, still = false }: { background: Background | null | undefined; still?: boolean }) {
  if (!background) return null;
  if (background.kind === "layers") {
    return (
      <div className="absolute inset-0 isolate" data-bg-layers={background.overlays.length}>
        <BackgroundLayer background={background.base} still={still} />
        {background.overlays.map((o) => (
          <OverlayCanvas key={o.id} layer={o} still={still} />
        ))}
      </div>
    );
  }
  if (background.kind === "loop") return <LoopCanvas config={background.loop} still={still} className="absolute inset-0" />;
  if (background.kind === "color") return <div className="absolute inset-0" style={{ background: background.color }} />;
  return <MediaBackground id={background.id} type={background.mediaType} still={still} />;
}

/** Animación encima del fondo, fusionada con mix-blend-mode. */
function OverlayCanvas({ layer, still }: { layer: OverlayLayer; still: boolean }) {
  return (
    <div className="absolute inset-0" style={{ mixBlendMode: layer.blend, opacity: layer.opacity }}>
      <LoopCanvas config={layer.loop} still={still} maxWidth={1280} className="absolute inset-0" />
    </div>
  );
}

function MediaBackground({ id, type, still }: { id: string; type: "image" | "video"; still: boolean }) {
  const url = useMediaUrl(id, still ? "thumb" : "blob");
  if (!url) return null;
  if (type === "video" && !still) return <VideoBackground key={url} url={url} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />;
}

/** Video de fondo: en silencio salvo en la ventana de salida, que habilita el sonido. */
function VideoBackground({ url }: { url: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const audio = useVideoAudio();
  const tick = useUnlockTick();
  const wantSound = !!audio && !audio.muted && audio.volume > 0;
  // Fuera de la salida (miniaturas, vista previa) siempre en bucle; en la salida, según la cabina.
  const loop = audio ? audio.loop !== false : true;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.volume = Math.max(0, Math.min(1, audio?.volume ?? 1));
    if (!wantSound) {
      v.muted = true;
      void v.play().catch(() => undefined);
      return;
    }
    v.muted = false;
    v.play().catch((err: unknown) => {
      // El navegador no deja arrancar con sonido sin un toque: sigue en silencio y avisa.
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        v.muted = true;
        void v.play().catch(() => undefined);
        reportAudioBlocked();
      }
    });
  }, [wantSound, audio?.volume, tick]);

  // Solo en la salida: avisa a la cabina en qué segundo va y obedece sus saltos.
  const isOutput = !!audio;
  useEffect(() => {
    const v = ref.current;
    if (!v || !isOutput) return;
    const id = Math.random().toString(36).slice(2);
    const report = () => reportVideoProgress(id, v);
    const events = ["timeupdate", "play", "pause", "ended", "seeked", "loadedmetadata"] as const;
    events.forEach((e) => v.addEventListener(e, report));
    const beat = setInterval(report, 1000);
    const off = onVideoCommand((m) => {
      const d = Number.isFinite(v.duration) ? v.duration : 0;
      const wasStopped = v.ended || v.paused;
      v.currentTime = m.type === "seek" ? Math.max(0, Math.min(d ? d - 0.05 : m.time, m.time)) : 0;
      if (m.type === "restart" || wasStopped) void v.play().catch(() => undefined);
      report();
    });
    return () => {
      events.forEach((e) => v.removeEventListener(e, report));
      clearInterval(beat);
      off();
      reportVideoGone(id);
    };
  }, [isOutput]);

  return <video ref={ref} src={url} className="absolute inset-0 h-full w-full object-cover" autoPlay muted loop={loop} playsInline data-video-loop={loop ? "on" : "off"} data-video-sound={wantSound ? "on" : "off"} />;
}

export function MediaImage({ id, className }: { id: string; className?: string }) {
  const url = useMediaUrl(id);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className={className} />;
}
