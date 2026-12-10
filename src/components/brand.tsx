import { cn } from "@/lib/utils";

/**
 * Marca de Mediahub: un monitor (marco) con la señal en el aire (bloque de color).
 * Usa currentColor para el marco y el color de acento para la señal.
 */
export function LogoMark({ className, signal = "var(--accent)" }: { className?: string; signal?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden>
      <rect x="2.5" y="5.5" width="27" height="21" fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="8" y="11" width="10" height="10" fill={signal} />
      <rect x="21" y="11" width="3" height="10" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-[19px] leading-none tracking-wide">Mediahub</span>
    </span>
  );
}
