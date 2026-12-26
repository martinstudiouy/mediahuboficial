"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TARGETS } from "@/lib/assistant/places";
import type { Spotlight } from "@/lib/assistant/use-assistant";

const PAD = 6;
const CARD = 260;
const SHOW_MS = 9000;

/** Señala un botón o panel sin bloquear la app: el operador puede tocarlo mientras está marcado. */
export function SpotlightLayer({ spot, onDone }: { spot: Spotlight; onDone: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const measure = () => {
      const el = [...document.querySelectorAll<HTMLElement>(TARGETS[spot.target].selector)].find((x) => x.getClientRects().length);
      setRect(el?.getBoundingClientRect() ?? null);
    };
    const first = requestAnimationFrame(measure);
    const again = setInterval(measure, 250);
    const end = setTimeout(onDone, SHOW_MS);
    // Se va al tocar cualquier lado: ya cumplió.
    window.addEventListener("pointerdown", onDone, { once: true });
    return () => {
      cancelAnimationFrame(first);
      clearInterval(again);
      clearTimeout(end);
      window.removeEventListener("pointerdown", onDone);
    };
  }, [spot, onDone]);

  if (!rect) return null;
  const below = rect.bottom + 90 < window.innerHeight;
  const left = Math.max(12, Math.min(rect.left + rect.width / 2 - CARD / 2, window.innerWidth - CARD - 12));
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[55]" role="status" data-testid="assistant-spotlight">
      <div
        className="assistant-ring absolute rounded-xl"
        style={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
      />
      <p
        className="absolute rounded-xl border border-border bg-surface px-3 py-2 text-[13px] leading-snug shadow-2xl"
        style={{ left, width: CARD, ...(below ? { top: rect.bottom + PAD + 10 } : { top: Math.max(12, Math.min(rect.top + 16, window.innerHeight - 110)) }) }}
      >
        {spot.note}
      </p>
    </div>,
    document.body,
  );
}
