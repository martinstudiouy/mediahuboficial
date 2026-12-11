"use client";

import { Clock, Layers, Sparkles } from "lucide-react";
import type { ServiceItem } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { formatDuration, parseDuration } from "@/lib/utils";

/** Inspector: propiedades del ítem elegido del servicio. */
export function Inspector({
  item,
  title,
  section,
  slides,
  liveIndex,
  canEdit,
  onDuration,
  onTransition,
}: {
  item: ServiceItem | null;
  title: string;
  section: { title: string; color: string } | null;
  slides: number;
  liveIndex: number;
  canEdit: boolean;
  onDuration: (sec: number) => void;
  onTransition: (el: HTMLElement) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-label={t("layout.inspector")} role="region">
      <div className="flex h-10 shrink-0 items-center border-b border-border px-3">
        <h2 className="label-tech">{t("layout.inspector")}</h2>
      </div>
      {item ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 text-sm">
          <div>
            <p className="label-tech">{t(`inspector.kind.${item.kind}` as MessageKey)}</p>
            <p className="mt-1 font-semibold leading-snug">{title}</p>
            {section ? (
              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
                <span className="size-2 rounded-full" style={{ background: section.color }} /> {section.title}
              </p>
            ) : null}
          </div>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[13px]">
            <dt className="flex items-center gap-1.5 text-muted">
              <Layers className="size-3.5" /> {t("inspector.slides")}
            </dt>
            <dd className="tabular-nums">{liveIndex >= 0 ? `${liveIndex + 1} / ${slides}` : slides}</dd>
            <dt className="flex items-center gap-1.5 text-muted">
              <Clock className="size-3.5" /> {t("inspector.duration")}
            </dt>
            <dd>
              {canEdit ? (
                <input
                  aria-label={t("inspector.duration")}
                  className="w-20 rounded-md border border-border bg-bg px-2 py-1 text-[13px] tabular-nums focus:border-accent focus:outline-none"
                  defaultValue={formatDuration(item.duration_sec)}
                  key={`${item.id}:${item.duration_sec}`}
                  onBlur={(e) => {
                    const v = parseDuration(e.target.value);
                    if (v !== null && v !== item.duration_sec) onDuration(v);
                    else e.target.value = formatDuration(item.duration_sec);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <span className="tabular-nums">{formatDuration(item.duration_sec)}</span>
              )}
            </dd>
            <dt className="flex items-center gap-1.5 text-muted">
              <Sparkles className="size-3.5" /> {t("tr.title")}
            </dt>
            <dd>
              <button
                type="button"
                disabled={!canEdit}
                onClick={(e) => onTransition(e.currentTarget)}
                className="press rounded-full bg-surface-2 px-2.5 py-1 text-[12px] hover:bg-accent/20 disabled:opacity-60"
              >
                {item.transition?.kind ? t(`tr.k.${item.transition.kind}` as MessageKey) : t("inspector.inherit")}
              </button>
            </dd>
          </dl>
        </div>
      ) : (
        <p className="p-4 text-center text-sm text-muted">{t("inspector.empty")}</p>
      )}
    </div>
  );
}
