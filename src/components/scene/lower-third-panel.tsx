"use client";

import { Eye, EyeOff, Pencil, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { LowerThirdArt } from "@/components/design/lower-third";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { BrandKitData } from "@/lib/brand/kit";
import { emptyLowerThird, FULL_WIDTH, LOWER_THIRD_TEMPLATES, normalizeLowerThird } from "@/lib/design/lower-thirds";
import { deleteTemplate, saveTemplate, useTemplates } from "@/lib/design/store";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { LowerThirdContent } from "@/lib/live/types";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

const AUTO_HIDE = [0, 5, 8, 15, 30] as const;
const AUTO_KEY = "mediahub-lt-autohide";

/** Miniatura 16:9 de un tercio inferior (las medidas en cqh escalan solas). */
export function LowerThirdThumb({ content, brand, className }: { content: LowerThirdContent; brand: BrandKitData; className?: string }) {
  const full = FULL_WIDTH.has(content.template);
  return (
    <div className={cn("relative aspect-video w-full overflow-hidden rounded-md bg-gradient-to-br from-[#2A2740] to-[#0B0A10] [container-type:size]", className)}>
      <div
        className={cn(
          "absolute flex",
          full ? "inset-x-0 bottom-[6cqh]" : "bottom-[7cqh] left-[5cqw] right-[5cqw]",
          !full && (content.side === "center" ? "justify-center" : content.side === "right" ? "justify-end" : "justify-start"),
        )}
      >
        <LowerThirdArt content={content} brand={brand} />
      </div>
    </div>
  );
}

/** Segmento "Tercios" de la pestaña Escena: orador, mensaje o redes sobre la salida. */
export function LowerThirdSegment() {
  const { t } = useI18n();
  const live = useLive();
  const { current } = useWorkspace();
  const wsId = current?.id;
  const saved = useTemplates(wsId, "lower_third");
  const brand = live.state.brand;
  const onAir = live.state.lowerThird;
  const [draft, setDraft] = useState<LowerThirdContent>(() => ({ ...emptyLowerThird(), title: "", subtitle: "" }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [autoHide, setAutoHide] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const v = Number(localStorage.getItem(AUTO_KEY));
    return (AUTO_HIDE as readonly number[]).includes(v) ? v : 0;
  });
  const set = (p: Partial<LowerThirdContent>) => setDraft((d) => ({ ...d, ...p }));
  const sample = { ...draft, title: draft.title || t("lt.sampleTitle"), subtitle: draft.subtitle || t("lt.sampleSubtitle") };

  const show = (c: LowerThirdContent) => live.showLowerThird(normalizeLowerThird(c), autoHide);
  const save = async () => {
    if (!wsId || !draft.title.trim()) return;
    const rec = await saveTemplate(wsId, "lower_third", draft.title, { lowerThird: normalizeLowerThird(draft) }, editingId ?? undefined);
    setEditingId(rec.id);
  };

  return (
    <div data-testid="scene-lower-thirds" className="space-y-3">
      {onAir ? (
        <div className="flex items-center gap-2 rounded-lg bg-live/10 px-2.5 py-2 ring-1 ring-live/40" data-testid="lt-on-air">
          <span className="tally-blink size-2 shrink-0 rounded-full bg-live" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-[12px]">
            <b>{onAir.title}</b> {onAir.subtitle ? <span className="text-muted">· {onAir.subtitle}</span> : null}
          </span>
          <Button size="sm" variant="live" onClick={live.hideLowerThird} data-testid="lt-hide">
            <EyeOff /> {t("lt.hide")}
          </Button>
        </div>
      ) : null}

      <div className="space-y-2 rounded-lg border border-border bg-surface-2/40 p-2.5">
        <Input aria-label={t("lt.title")} placeholder={t("lt.titlePh")} value={draft.title} onChange={(e) => set({ title: e.target.value })} data-testid="lt-title" />
        <Input aria-label={t("lt.subtitle")} placeholder={t("lt.subtitlePh")} value={draft.subtitle ?? ""} onChange={(e) => set({ subtitle: e.target.value })} data-testid="lt-subtitle" />

        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t("lt.style")}>
          {LOWER_THIRD_TEMPLATES.map((tpl) => (
            <button
              key={tpl}
              type="button"
              role="radio"
              aria-checked={draft.template === tpl}
              onClick={() => set({ template: tpl })}
              className={cn("press rounded-md p-0.5 text-left text-[10px] text-muted", draft.template === tpl ? "ring-2 ring-accent" : "ring-1 ring-white/5 hover:ring-muted")}
              data-lt-template={tpl}
            >
              <LowerThirdThumb content={{ ...sample, template: tpl }} brand={brand} />
              <span className="mt-0.5 block px-0.5">{t(`lt.tpl.${tpl}` as MessageKey)}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-md bg-bg p-0.5" role="radiogroup" aria-label={t("lt.side")}>
            {(["left", "center", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                aria-checked={draft.side === side}
                onClick={() => set({ side })}
                className={cn("rounded px-2 py-1 text-[11px]", draft.side === side ? "bg-accent text-white" : "text-muted hover:text-fg")}
              >
                {t(`lt.side.${side}` as MessageKey)}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1 text-[11px] text-muted" title={t("lt.accent")}>
            <input
              type="color"
              value={draft.accent ?? brand.palette.primary ?? "#6E4BFF"}
              onChange={(e) => set({ accent: e.target.value })}
              className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
              aria-label={t("lt.accent")}
            />
          </label>
          <Select
            aria-label={t("lt.autoHide")}
            className="h-7 flex-1 py-0 text-[11px]"
            value={autoHide}
            onChange={(e) => {
              const v = Number(e.target.value);
              setAutoHide(v);
              localStorage.setItem(AUTO_KEY, String(v));
            }}
          >
            {AUTO_HIDE.map((s) => (
              <option key={s} value={s}>
                {s === 0 ? t("lt.autoHide.never") : t("lt.autoHide.after", { s })}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex gap-1.5">
          <Button variant="primary" className="flex-1" disabled={!draft.title.trim()} onClick={() => show(draft)} data-testid="lt-show">
            <Eye /> {t("lt.show")}
          </Button>
          <Button variant="secondary" disabled={!draft.title.trim() || !wsId} onClick={() => void save()} data-testid="lt-save" title={t("lt.save")}>
            <Save /> {editingId ? t("lt.update") : t("lt.save")}
          </Button>
        </div>
      </div>

      <div>
        <h3 className="label-tech mb-1.5">{t("lt.saved")}</h3>
        {saved?.length ? (
          <ul className="space-y-1.5" data-testid="lt-saved">
            {saved.map((rec) => {
              const c = normalizeLowerThird(rec.data.lowerThird);
              const active = onAir && onAir.title === c.title && onAir.subtitle === c.subtitle && onAir.template === c.template;
              return (
                <li key={rec.id} className={cn("flex items-center gap-2 rounded-lg border border-border bg-surface-2/50 p-1.5", active && "ring-1 ring-live")}>
                  <LowerThirdThumb content={c} brand={brand} className="w-20 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium">{c.title}</span>
                    {c.subtitle ? <span className="block truncate text-[11px] text-muted">{c.subtitle}</span> : null}
                  </span>
                  <button
                    type="button"
                    className="press rounded-md p-1.5 text-muted hover:text-fg"
                    aria-label={t("common.edit")}
                    title={t("common.edit")}
                    onClick={() => {
                      setDraft(c);
                      setEditingId(rec.id);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button type="button" className="press rounded-md p-1.5 text-muted hover:text-live" aria-label={t("common.delete")} title={t("common.delete")} onClick={() => void deleteTemplate(rec.id)}>
                    <Trash2 className="size-3.5" />
                  </button>
                  <Button size="sm" variant={active ? "live" : "primary"} onClick={() => (active ? live.hideLowerThird() : show(c))}>
                    {active ? <EyeOff /> : <Eye />}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[12px] text-muted">{t("lt.savedEmpty")}</p>
        )}
      </div>
    </div>
  );
}
