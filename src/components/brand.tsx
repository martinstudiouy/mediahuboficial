"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Símbolo de Mediahub (el mismo de Creatorloops): dos anillos entrelazados, uno
 * con el degradé violeta → naranja y otro en el color del texto. Con `signal`
 * el primer anillo toma ese color (por ejemplo, el primario del kit de marca).
 */
export function LogoMark({ className, signal }: { className?: string; signal?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("size-7", className)} aria-hidden>
      <defs>
        <linearGradient id={`mh-g-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B6CFF" />
          <stop offset="1" stopColor="#FF7A59" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="32" r="15" fill="none" stroke={signal ?? `url(#mh-g-${id})`} strokeWidth="6" />
      <circle cx="40" cy="32" r="15" fill="none" stroke="currentColor" strokeWidth="6" strokeOpacity="0.92" />
    </svg>
  );
}

/** Palabra de marca: MEDIA en Raleway regular espaciada y HUB en negrita violeta. */
export function WordmarkText({ className }: { className?: string }) {
  return (
    <span className={cn("wordmark text-[13px] leading-none", className)}>
      MEDIA<b>HUB</b>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <LogoMark />
      <WordmarkText />
    </span>
  );
}
