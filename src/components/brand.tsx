import { cn } from "@/lib/utils";

/**
 * Marca de Mediahub: un monitor (marco) con la señal en el aire (bloque de color).
 * Usa currentColor para el marco y el color de acento para la señal.
 */
export function LogoMark({ className, signal = "var(--accent)" }: { className?: string; signal?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden>
      <rect x="2.5" y="5.5" width="27" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <rect x="7.5" y="10.5" width="11" height="11" rx="2.5" fill={signal} />
      <rect x="21" y="10.5" width="3.5" height="11" rx="1.5" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-[18px] leading-none">Mediahub</span>
    </span>
  );
}
