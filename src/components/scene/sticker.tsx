"use client";

import { useId, type CSSProperties } from "react";
import type { PlacedSticker } from "@/lib/live/types";
import { stickerAnchor, stickerDef, type StickerDef } from "@/lib/scene/stickers";
import { cn } from "@/lib/utils";

/** Contorno de la insignia en un lienzo de 64×64. */
const SHAPES = {
  circle: "M32 2a30 30 0 1 1 0 60 30 30 0 0 1 0-60z",
  blob: "M34 3c14 1 27 11 27 27 0 17-12 31-29 31C15 61 3 49 3 33 3 16 18 2 34 3z",
  burst:
    "M32 1l6 8 10-3 2 10 10 3-4 9 7 8-8 6 2 10-10 1-3 10-9-4-8 7-6-8-10 3-2-10-10-3 4-9-7-8 8-6-2-10 10-1 3-10 9 4z",
} as const;

/** Dibujo de un sticker (sin posición): sirve en la salida, en miniaturas y en el selector. */
export function StickerArt({ def, text, className, style }: { def: StickerDef; text?: string; className?: string; style?: CSSProperties }) {
  const gid = useId().replace(/:/g, "");
  if (def.kind === "text") {
    return (
      <span
        className={cn("inline-block whitespace-nowrap rounded-full font-extrabold tracking-tight", className)}
        style={{
          background: `linear-gradient(135deg, ${def.colors[0]}, ${def.colors[1]})`,
          color: def.ink,
          padding: "0.28em 0.8em 0.32em",
          transform: `rotate(${def.tilt ?? 0}deg)`,
          boxShadow: "0 0.08em 0 rgba(0,0,0,.25), 0 0.25em 0.6em rgba(0,0,0,.35), inset 0 0 0 0.09em rgba(255,255,255,.55)",
          fontFamily: "var(--font-heading, inherit)",
          ...style,
        }}
      >
        {text ?? def.id}
      </span>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className={className} style={{ transform: `rotate(${def.tilt ?? 0}deg)`, overflow: "visible", ...style }} aria-hidden>
      <defs>
        <linearGradient id={`g${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={def.colors[0]} />
          <stop offset="1" stopColor={def.colors[1]} />
        </linearGradient>
        <filter id={`s${gid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodOpacity="0.45" />
        </filter>
      </defs>
      <g filter={`url(#s${gid})`}>
        <path d={SHAPES[def.shape ?? "circle"]} fill={`url(#g${gid})`} stroke="#fff" strokeOpacity="0.85" strokeWidth="2.2" strokeLinejoin="round" />
        <g transform="translate(9.6 9.6) scale(0.7)" fill={def.ink}>
          {def.paths?.map((d) => (
            <path key={d} d={d} fillRule="evenodd" />
          ))}
        </g>
      </g>
    </svg>
  );
}

/** Stickers ubicados sobre un lienzo 16:9 (usa unidades cqh del contenedor). */
export function StickerLayer({ stickers, animate = true }: { stickers: PlacedSticker[] | undefined; animate?: boolean }) {
  if (!stickers?.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0" data-stickers={stickers.length}>
      {stickers.map((p) => {
        const def = stickerDef(p.sticker);
        if (!def) return null;
        const a = stickerAnchor(p.pos);
        const size = 17 * p.scale;
        return (
          <div
            key={p.id}
            className="absolute"
            style={{ left: a.left, top: a.top, transform: `translate(${a.tx}, ${a.ty})` }}
            data-sticker={p.sticker}
          >
            <div className={cn("sticker-in", animate && p.anim !== "none" && `sticker-${p.anim}`)}>
              {def.kind === "text" ? (
                <StickerArt def={def} text={p.text} style={{ fontSize: `${size * 0.36}cqh` }} />
              ) : (
                <StickerArt def={def} style={{ width: `${size}cqh`, height: `${size}cqh` }} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
