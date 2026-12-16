"use client";

import { useI18n } from "@/lib/i18n";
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
  const { t } = useI18n();
  const now = useSyncExternalStore(subscribe, () => Math.floor((tick || Date.now()) / 1000), () => 0);
  const text = now ? new Date(now * 1000).toLocaleTimeString("es", { hour12: false }) : "--:--:--";
  return (
    <time className="hidden rounded-md bg-bg px-2.5 py-1 font-mono text-[13px] tabular-nums text-fg md:inline" aria-label={t("a11y.time")}>
      {text}
    </time>
  );
}
