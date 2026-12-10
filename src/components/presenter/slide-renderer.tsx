"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { CSSProperties } from "react";
import { DEFAULT_THEME, type Slide, type SlideTheme } from "@/lib/live/types";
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
}: Props) {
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

  const content = showText ? (
    <div className="flex h-full w-full flex-col items-center justify-center px-[7cqw] py-[8cqh]">
      <div style={textStyle} className={cn("w-full font-semibold leading-[1.22] tracking-tight", isScripture && "font-medium leading-[1.35]")}>
        {slide.lines.map((line, i) => (
          <p key={i} className="text-balance">
            {line}
          </p>
        ))}
        {slide.subtitle ? (
          <p className="mt-[2cqh] font-normal opacity-75" style={{ fontSize: `${base * 0.45}cqh` }}>
            {slide.subtitle}
          </p>
        ) : null}
      </div>
      {slide.footer ? (
        <p className="absolute bottom-[4cqh] left-0 right-0 text-center font-mono uppercase tracking-[0.18em] opacity-75" style={{ color: theme.textColor, fontSize: "2.6cqh" }}>
          {slide.footer}
        </p>
      ) : null}
    </div>
  ) : logo && !blackout ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-[3cqh]">
      <span className="text-white">
        <LogoMark className="h-[20cqh] w-[20cqh]" signal="#c6f432" />
      </span>
      {workspaceName ? (
        <p className="font-display tracking-wide text-white" style={{ fontSize: "7cqh" }}>
          {workspaceName}
        </p>
      ) : null}
    </div>
  ) : null;

  const key = blackout ? "black" : logo ? "logo" : clearText || !slide ? "empty" : slide.id;

  return (
    <div
      className={cn("relative aspect-video w-full overflow-hidden select-none [container-type:size]", className)}
      style={{ background: blackout ? "#000" : theme.background }}
      aria-live="polite"
    >
      {animate ? (
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={key}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="absolute inset-0">{content}</div>
      )}
      {watermark && !blackout ? (
        <span className="absolute bottom-[2cqh] right-[2cqw] font-mono uppercase tracking-widest text-white/35" style={{ fontSize: "2cqh" }}>
          Mediahub
        </span>
      ) : null}
    </div>
  );
}
