"use client";

import type { CSSProperties } from "react";
import { MediaImage } from "@/components/media/background-layer";
import { StickerArt } from "@/components/scene/sticker";
import { fontStack, type BrandKitData } from "@/lib/brand/kit";
import { CANVAS_RATIO } from "@/lib/design/ops";
import type { Design, DesignElement } from "@/lib/design/types";
import { useEnsureFont } from "@/lib/fonts/google";
import { stickerDef } from "@/lib/scene/stickers";
import { cn } from "@/lib/utils";

/** Familia CSS de un texto: las del kit de marca o una de Google Fonts. */
export function designFont(font: string | undefined, brand: BrandKitData): string {
  if (!font || font === "heading") return fontStack(brand.fonts.heading);
  if (font === "body") return fontStack(brand.fonts.body);
  return `"${font}", ${fontStack(brand.fonts.body)}`;
}

/** Radio de esquina en cqh (el % se toma del lado menor, así las esquinas quedan redondas). */
function radiusCqh(el: DesignElement): string | undefined {
  if (!el.radius) return undefined;
  const minSide = Math.min(el.w * CANVAS_RATIO, el.h);
  return `${(el.radius / 100) * minSide}cqh`;
}

export function fillCss(el: DesignElement): string {
  const a = el.fill ?? "#6E4BFF";
  return el.fill2 ? `linear-gradient(${el.gradientAngle ?? 135}deg, ${a}, ${el.fill2})` : a;
}

const POLYGONS: Record<string, string> = {
  triangle: "polygon(50% 0%, 100% 100%, 0% 100%)",
  diamond: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  star: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
};

function TextContent({ el, brand }: { el: DesignElement; brand: BrandKitData }) {
  const custom = el.font && el.font !== "heading" && el.font !== "body" ? el.font : undefined;
  useEnsureFont(custom);
  const style: CSSProperties = {
    fontFamily: designFont(el.font, brand),
    fontSize: `${el.size ?? 6}cqh`,
    fontWeight: el.weight ?? 600,
    fontStyle: el.italic ? "italic" : undefined,
    color: el.color ?? "#ffffff",
    textAlign: el.align ?? "center",
    lineHeight: el.lineHeight ?? 1.15,
    letterSpacing: el.letterSpacing ? `${el.letterSpacing}em` : undefined,
    textTransform: el.uppercase ? "uppercase" : undefined,
    textShadow: el.shadow ? "0 0.25cqh 1.2cqh rgba(0,0,0,.6)" : undefined,
  };
  return (
    <div className="flex h-full w-full flex-col justify-center" style={style}>
      <p className="whitespace-pre-wrap break-words text-balance">{el.text || "\u00a0"}</p>
    </div>
  );
}

function ShapeContent({ el }: { el: DesignElement }) {
  const shape = el.shape ?? "rect";
  const style: CSSProperties = { background: fillCss(el), width: "100%", height: "100%" };
  if (shape === "rect") {
    style.borderRadius = radiusCqh(el);
    if (el.stroke && el.strokeWidth) style.boxShadow = `inset 0 0 0 ${el.strokeWidth}cqh ${el.stroke}`;
  } else if (shape === "ellipse") {
    style.borderRadius = "50%";
    if (el.stroke && el.strokeWidth) style.boxShadow = `inset 0 0 0 ${el.strokeWidth}cqh ${el.stroke}`;
  } else if (shape === "line") {
    style.borderRadius = "999px";
  } else {
    style.clipPath = POLYGONS[shape];
  }
  return <div style={style} />;
}

function StickerContent({ el }: { el: DesignElement }) {
  const def = el.sticker ? stickerDef(el.sticker) : undefined;
  if (!def) return null;
  return (
    <div className="flex h-full w-full items-center justify-center">
      {def.kind === "text" ? (
        <StickerArt def={def} text={el.stickerText} style={{ fontSize: `${el.h * 0.42}cqh` }} />
      ) : (
        <StickerArt def={def} className="h-full w-full" />
      )}
    </div>
  );
}

export function ElementContent({ el, brand }: { el: DesignElement; brand: BrandKitData }) {
  switch (el.type) {
    case "text":
      return <TextContent el={el} brand={brand} />;
    case "shape":
      return <ShapeContent el={el} />;
    case "image":
      return el.mediaId ? (
        <div className="h-full w-full overflow-hidden" style={{ borderRadius: radiusCqh(el) }}>
          <MediaImage id={el.mediaId} className={cn("h-full w-full", el.fit === "contain" ? "object-contain" : "object-cover")} />
        </div>
      ) : (
        <div className="h-full w-full bg-white/10" />
      );
    case "sticker":
      return <StickerContent el={el} />;
  }
}

export function elementBoxStyle(el: DesignElement): CSSProperties {
  return {
    left: `${el.x}%`,
    top: `${el.y}%`,
    width: `${el.w}%`,
    height: `${el.h}%`,
    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
    opacity: el.opacity,
  };
}

/** Dibuja un diseño libre sobre el lienzo 16:9 (usa unidades cqh del contenedor). */
export function DesignLayer({ design, brand, animate = false }: { design: Design; brand: BrandKitData; animate?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0" data-design={design.length}>
      {design.map((el) =>
        el.hidden ? null : (
          <div key={el.id} className="absolute" style={elementBoxStyle(el)} data-el-type={el.type}>
            <div
              className={cn("h-full w-full", animate && el.anim && el.anim !== "none" && `design-in design-in-${el.anim}`)}
              style={animate && el.delay ? { animationDelay: `${el.delay}s` } : undefined}
            >
              <ElementContent el={el} brand={brand} />
            </div>
          </div>
        ),
      )}
    </div>
  );
}
