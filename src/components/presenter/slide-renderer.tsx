"use client";

import { useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { AnimatedLines, BackgroundTransition, TransitionLayer } from "@/components/presenter/transition-layer";
import { DEFAULT_TRANSITION, effectiveTransition, mergeTransition, type TransitionSpec } from "@/lib/live/transitions";
import { BackgroundLayer, MediaImage } from "@/components/media/background-layer";
import { DEFAULT_THEME, type Background, type Slide, type SlideTheme } from "@/lib/live/types";
import { LogoMark } from "@/components/brand";
import { cn } from "@/lib/utils";

interface Props {
  slide: Slide | null;
  theme?: SlideTheme;
  blackout?: boolean;
  logo?: boolean;
  clearText?: boolean;
  watermark?: boolean;
  workspaceName?: string;
  animate?: boolean;
  className?: string;
  /** Fondo en vivo (loop o medio). Las diapositivas de anuncio pueden traer el suyo. */
  background?: Background | null;
  /** Dibuja un cuadro fijo del fondo (miniaturas). */
  stillBackground?: boolean;
  /** Transición global (la diapositiva puede traer la suya). Solo se usa con `animate`. */
  transition?: TransitionSpec;
  /** El plan permite transiciones avanzadas y animación de texto. */
  transitionsAdvanced?: boolean;
}

/**
 * El mismo componente dibuja miniaturas, vista previa y la salida del proyector,
 * así lo que ve el operador es exactamente lo que se proyecta.
 * Usa unidades de contenedor (cqh) para escalar el texto a cualquier tamaño.
 */
export function SlideRenderer({
  slide,
  theme = DEFAULT_THEME,
  blackout,
  logo,
  clearText,
  watermark,
  workspaceName,
  animate = false,
  className,
  background,
  stillBackground = false,
  transition = DEFAULT_TRANSITION,
  transitionsAdvanced = false,
}: Props) {
  const reducedMotion = useReducedMotion() ?? false;
  const spec = effectiveTransition(mergeTransition(transition, slide?.transition), { advanced: transitionsAdvanced, reducedMotion });
  const textAnim = animate ? spec.text : "none";
  const showText = !blackout && !logo && !clearText && slide;
  const lineCount = Math.max(slide?.lines.length ?? 1, 1);
  const longest = Math.max(...(slide?.lines.map((l) => l.length) ?? [1]), 1);
  const totalChars = slide?.lines.reduce((n, l) => n + l.length, 0) ?? 1;
  const isScripture = slide?.kind === "scripture";
  // Tamaño base: la Biblia escala por área (raíz de los caracteres); las letras por líneas y largo.
  const base = isScripture
    ? Math.max(4.6, Math.min(8.5, Math.sqrt(10500 / Math.max(totalChars, 1))))
    : slide?.kind === "title"
      ? 12
      : Math.max(5.2, Math.min(11, 62 / lineCount, 520 / longest));
  const fontSize = `${base * theme.fontScale}cqh`;

  const textStyle: CSSProperties = {
    color: theme.textColor,
    fontSize,
    textAlign: theme.align,
    textShadow: theme.textShadow ? "0 0.25cqh 1.2cqh rgba(0,0,0,.65)" : undefined,
  };

  const isAnnouncement = slide?.kind === "announcement";
  const layout = slide?.layout ?? "text";

  const content = showText && isAnnouncement ? (
    <div className={cn("flex h-full w-full", layout === "split" ? "flex-row" : "flex-col")}>
      {slide.mediaId && layout !== "text" ? (
        <div className={cn("relative overflow-hidden", layout === "split" ? "h-full w-1/2" : "absolute inset-0")}>
          <MediaImage id={slide.mediaId} className="h-full w-full object-cover" />
        </div>
      ) : null}
      {layout !== "image" || !slide.mediaId ? (
        <div
          className={cn(
            "relative flex flex-1 flex-col justify-center gap-[3cqh] px-[7cqw]",
            layout === "split" ? "items-start text-left" : "items-center text-center",
          )}
          style={{ color: theme.textColor, textShadow: theme.textShadow ? "0 0.25cqh 1.2cqh rgba(0,0,0,.55)" : undefined }}
        >
          {slide.lines[0] ? (
            <AnimatedLines
              lines={[slide.lines[0]]}
              animation={textAnim}
              lineClassName="font-display text-balance leading-[0.95]"
              lineStyle={{ fontSize: `${(layout === "split" ? 9 : 12) * theme.fontScale}cqh` }}
            />
          ) : null}
          {slide.subtitle ? (
            <p className="max-w-[60ch] whitespace-pre-line text-pretty opacity-85" style={{ fontSize: `${4.2 * theme.fontScale}cqh`, lineHeight: 1.3 }}>
              {slide.subtitle}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  ) : showText ? (
    <div className="flex h-full w-full flex-col items-center justify-center px-[7cqw] py-[8cqh]">
      <div style={textStyle} className={cn("w-full font-semibold leading-[1.22] tracking-tight", isScripture && "font-medium leading-[1.35]")}>
        <AnimatedLines lines={slide.lines} animation={textAnim} lineClassName="text-balance" />
        {slide.subtitle ? (
          <p className="mt-[2cqh] font-normal opacity-75" style={{ fontSize: `${base * 0.45}cqh` }}>
            {slide.subtitle}
          </p>
        ) : null}
      </div>
      {slide.footer ? (
        <p className="absolute bottom-[4cqh] left-0 right-0 text-center font-medium uppercase tracking-[0.12em] opacity-70" style={{ color: theme.textColor, fontSize: "2.6cqh" }}>
          {slide.footer}
        </p>
      ) : null}
    </div>
  ) : logo && !blackout ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-[3cqh]">
      <span className="text-white">
        <LogoMark className="h-[20cqh] w-[20cqh]" signal="#0a84ff" />
      </span>
      {workspaceName ? (
        <p className="font-display tracking-wide text-white" style={{ fontSize: "7cqh" }}>
          {workspaceName}
        </p>
      ) : null}
    </div>
  ) : null;

  const bgShown = blackout || logo ? null : (slide?.background ?? background);
  const key = blackout ? "black" : logo ? "logo" : clearText || !slide ? "empty" : slide.id;

  return (
    <div
      className={cn("relative aspect-video w-full overflow-hidden select-none [container-type:size]", className)}
      style={{ background: blackout ? "#000" : theme.background }}
      aria-live="polite"
    >
      {animate ? (
        <BackgroundTransition spec={spec} bgKey={bgShown?.id ?? "none"}>
          <BackgroundLayer background={bgShown} still={stillBackground} />
        </BackgroundTransition>
      ) : (
        <BackgroundLayer key={bgShown?.id ?? "none"} background={bgShown} still={stillBackground} />
      )}
      {animate ? (
        <TransitionLayer spec={spec} contentKey={key}>
          {content}
        </TransitionLayer>
      ) : (
        <div className="absolute inset-0">{content}</div>
      )}
      {watermark && !blackout ? (
        <span className="absolute bottom-[2cqh] right-[2cqw] font-semibold text-white/35" style={{ fontSize: "2cqh" }}>
          Mediahub
        </span>
      ) : null}
    </div>
  );
}
