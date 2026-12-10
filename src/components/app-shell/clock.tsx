"use client";

import { useSyncExternalStore } from "react";

let tick = 0;
function subscribe(callback: () => void): () => void {
  const id = setInterval(() => {
    tick = Date.now();
    callback();
  }, 1000);
  return () => clearInterval(id);
}

/** Reloj de pared en formato de código de tiempo (HH:MM:SS), como en una sala de control. */
export function Clock() {
  const now = useSyncExternalStore(subscribe, () => Math.floor((tick || Date.now()) / 1000), () => 0);
  const text = now ? new Date(now * 1000).toLocaleTimeString("es", { hour12: false }) : "--:--:--";
  return (
    <time className="hidden border border-border bg-bg px-2 py-1 font-mono text-[12px] tabular-nums text-fg md:inline" aria-label="Hora">
      {text}
    </time>
  );
}
