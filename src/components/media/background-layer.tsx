"use client";

import type { Background, OverlayLayer } from "@/lib/live/types";
import { useMediaUrl } from "@/lib/media/store";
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
  if (type === "video" && !still) {
    return <video key={url} src={url} className="absolute inset-0 h-full w-full object-cover" autoPlay muted loop playsInline />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />;
}

export function MediaImage({ id, className }: { id: string; className?: string }) {
  const url = useMediaUrl(id);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className={className} />;
}
