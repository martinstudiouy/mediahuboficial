"use client";

import { Cloud, CloudOff, HardDrive, Loader2, TriangleAlert, Check } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n";
import { getServerSyncSnapshot, getSyncSnapshot, subscribeSync } from "@/lib/sync/status";
import { cn } from "@/lib/utils";

export function SaveStatus({ className }: { className?: string }) {
  const { t } = useI18n();
  const snap = useSyncExternalStore(subscribeSync, getSyncSnapshot, getServerSyncSnapshot);

  const config = {
    saved: { icon: <Check />, text: t("save.saved"), tone: "text-ok" },
    saving: { icon: <Loader2 className="animate-spin" />, text: t("save.saving"), tone: "text-muted" },
    syncing: { icon: <Cloud className="animate-pulse" />, text: t("save.syncing"), tone: "text-muted" },
    offline: { icon: <CloudOff />, text: t("save.offline"), tone: "text-warn" },
    local: { icon: <HardDrive />, text: t("save.local"), tone: "text-muted" },
    error: { icon: <TriangleAlert />, text: t("save.error"), tone: "text-live" },
  }[snap.error ? "error" : snap.save];

  return (
    <div
      role="status"
      aria-live="polite"
      title={snap.error ?? undefined}
      className={cn("flex items-center gap-1.5 border border-border bg-bg px-2 py-1 font-mono text-[11px] uppercase tracking-wider [&_svg]:size-3.5", config.tone, className)}
    >
      {config.icon}
      <span className="hidden sm:inline">{config.text}</span>
    </div>
  );
}
