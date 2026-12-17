"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { fontStack, type BrandKitData } from "@/lib/brand/kit";
import { FULL_WIDTH } from "@/lib/design/lower-thirds";
import type { LowerThirdContent, LowerThirdState } from "@/lib/live/types";
import { cn } from "@/lib/utils";

/** Dibujo de un tercio inferior (sin animación ni posición): salida, vista previa y selector. */
export function LowerThirdArt({ content, brand }: { content: LowerThirdContent; brand: BrandKitData }) {
  const accent = content.accent ?? brand.palette.primary ?? "#6E4BFF";
  const head = fontStack(brand.fonts.heading);
  const body = fontStack(brand.fonts.body);
  const title: CSSProperties = { fontFamily: head, fontSize: "4.6cqh", fontWeight: 800, lineHeight: 1.1 };
  const sub: CSSProperties = { fontFamily: body, fontSize: "2.7cqh", fontWeight: 500, lineHeight: 1.2 };
  const t = content.title || "\u00a0";
  const s = content.subtitle;
  const align = content.side === "center" ? "items-center text-center" : content.side === "right" ? "items-end text-right" : "items-start text-left";

  switch (content.template) {
    case "pill":
      return (
        <div className={cn("flex flex-col gap-[0.8cqh]", align)}>
          <span className="rounded-full px-[2.6cqh] py-[1.1cqh] text-white shadow-lg" style={{ ...title, background: `linear-gradient(135deg, ${accent}, ${accent}bb)` }}>
            {t}
          </span>
          {s ? (
            <span className="rounded-full bg-white/90 px-[2cqh] py-[0.7cqh] text-[#15141E]" style={sub}>
              {s}
            </span>
          ) : null}
        </div>
      );
    case "bold":
      return (
        <div className={cn("flex flex-col", align)}>
          <span className="px-[2.4cqh] py-[1.2cqh] uppercase tracking-wide text-white" style={{ ...title, background: accent }}>
            {t}
          </span>
          {s ? (
            <span className="ml-[2cqh] bg-[#0B0A10] px-[2.4cqh] py-[0.9cqh] text-white/90" style={sub}>
              {s}
            </span>
          ) : null}
        </div>
      );
    case "minimal":
      return (
        <div className={cn("flex flex-col gap-[0.6cqh] text-white", align)} style={{ textShadow: "0 0.3cqh 1.4cqh rgba(0,0,0,.7)" }}>
          <span style={title}>{t}</span>
          <span className="lt-line block h-[0.5cqh] w-[12cqh] rounded-full" style={{ background: accent }} />
          {s ? <span style={{ ...sub, opacity: 0.9 }}>{s}</span> : null}
        </div>
      );
    case "news":
      return (
        <div className="flex w-full items-stretch bg-[#0B0A10]/92 text-white shadow-2xl">
          <span className="flex items-center px-[3cqh] py-[1.6cqh] uppercase" style={{ ...title, background: accent }}>
            {t}
          </span>
          {s ? (
            <span className="flex flex-1 items-center px-[3cqh]" style={{ ...sub, fontSize: "3.1cqh" }}>
              {s}
            </span>
          ) : null}
        </div>
      );
    case "split":
      return (
        <div className="flex items-stretch shadow-xl">
          <span className="flex items-center px-[2.4cqh] py-[1.3cqh] text-white" style={{ ...title, background: accent }}>
            {t}
          </span>
          {s ? (
            <span className="flex items-center bg-[#F3F1EC] px-[2.4cqh] text-[#15141E]" style={sub}>
              {s}
            </span>
          ) : null}
        </div>
      );
    case "card":
      return (
        <div className={cn("flex flex-col gap-[0.6cqh] rounded-[2cqh] bg-[#F3F1EC] px-[3cqh] py-[2cqh] text-[#15141E] shadow-2xl", align)}>
          <span className="flex items-center gap-[1.2cqh]" style={title}>
            <span className="inline-block size-[1.6cqh] shrink-0 rounded-full" style={{ background: accent }} />
            {t}
          </span>
          {s ? <span style={{ ...sub, opacity: 0.75 }}>{s}</span> : null}
        </div>
      );
    case "neon":
      return (
        <div
          className={cn("flex flex-col gap-[0.6cqh] rounded-[1.6cqh] bg-[#0B0A10]/80 px-[3cqh] py-[1.8cqh] text-white", align)}
          style={{ boxShadow: `0 0 0 0.3cqh ${accent}, 0 0 3cqh ${accent}99, inset 0 0 2cqh ${accent}55` }}
        >
          <span style={{ ...title, textShadow: `0 0 1.6cqh ${accent}` }}>{t}</span>
          {s ? <span style={{ ...sub, color: "#A996FF" }}>{s}</span> : null}
        </div>
      );
    default:
      return (
        <div className="flex items-stretch bg-[#0B0A10]/88 text-white shadow-2xl">
          <span className="w-[0.9cqh] shrink-0" style={{ background: accent }} />
          <div className={cn("flex flex-col gap-[0.5cqh] px-[2.6cqh] py-[1.6cqh]", align)}>
            <span style={title}>{t}</span>
            {s ? <span style={{ ...sub, opacity: 0.8 }}>{s}</span> : null}
          </div>
        </div>
      );
  }
}

/** Tercio inferior sobre la salida, con animación de entrada y salida. */
export function LowerThirdView({ state, brand, animate }: { state: LowerThirdState | null | undefined; brand: BrandKitData; animate: boolean }) {
  const reduced = useReducedMotion() ?? false;
  const motionOn = animate && !reduced;
  const full = state ? FULL_WIDTH.has(state.template) : false;
  const from = state?.side === "center" ? "inset(0% 50% 0% 50%)" : state?.side === "right" ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";
  return (
    <AnimatePresence>
      {state ? (
        <motion.div
          key={state.id}
          className={cn(
            "pointer-events-none absolute flex",
            full ? "inset-x-0 bottom-[6cqh]" : "bottom-[7cqh] left-[5cqw] right-[5cqw]",
            !full && (state.side === "center" ? "justify-center" : state.side === "right" ? "justify-end" : "justify-start"),
          )}
          data-lower-third={state.template}
          initial={motionOn ? { clipPath: full ? "inset(0% 100% 0% 0%)" : from, opacity: 0.6 } : false}
          animate={{ clipPath: "inset(0% 0% 0% 0%)", opacity: 1, transition: { duration: motionOn ? 0.6 : 0, ease: [0.22, 1, 0.36, 1] } }}
          exit={motionOn ? { clipPath: full ? "inset(0% 0% 0% 100%)" : from, opacity: 0, transition: { duration: 0.45, ease: [0.64, 0, 0.78, 0] } } : { opacity: 0, transition: { duration: 0 } }}
        >
          <LowerThirdArt content={state} brand={brand} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
