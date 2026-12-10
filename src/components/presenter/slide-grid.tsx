"use client";

import { Minus, Plus } from "lucide-react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { useI18n } from "@/lib/i18n";
import type { BrandKitData } from "@/lib/brand/kit";
import type { Background, Slide } from "@/lib/live/types";
import { groupColor } from "@/lib/songs/colors";
import { cn } from "@/lib/utils";

/** Grupos consecutivos en el orden de la canción (Verso 1, Coro, Verso 2, Coro…). */
export function slideGroups(slides: Slide[]): Array<{ label: string; group: Slide["group"]; first: number }> {
  const out: Array<{ label: string; group: Slide["group"]; first: number }> = [];
  slides.forEach((s, i) => {
    const label = s.label ?? "";
    if (i === 0 || slides[i - 1].label !== s.label) out.push({ label, group: s.group, first: i });
  });
  return out;
}

export function GroupChips({ slides, onPick, activeIndex }: { slides: Slide[]; onPick: (index: number) => void; activeIndex: number }) {
  const groups = slideGroups(slides);
  if (groups.length <= 1) return null;
  return (
    <div className="flex min-w-0 flex-wrap gap-1">
      {groups.map((g, i) => {
        const next = groups[i + 1]?.first ?? slides.length;
        const active = activeIndex >= g.first && activeIndex < next;
        return (
          <button
            key={`${g.first}`}
            onClick={() => onPick(g.first)}
            className={cn(
              "h-6 rounded-md px-2.5 text-[11px] font-semibold text-white transition-[filter,outline] hover:brightness-110",
              active && "outline outline-2 outline-offset-1 outline-fg",
            )}
            style={{ background: groupColor(g.group) }}
          >
            {g.label}
          </button>
        );
      })}
    </div>
  );
}

export function SlideGrid({
  slides,
  brand,
  background,
  liveIndex,
  nextIndex,
  size,
  onSize,
  onFire,
  onSlideMenu,
  customTransitions,
}: {
  slides: Slide[];
  brand: BrandKitData;
  background: Background | null;
  liveIndex: number;
  nextIndex: number;
  size: number;
  onSize: (size: number) => void;
  onFire: (index: number) => void;
  /** Clic derecho sobre una diapositiva (opciones por diapositiva). */
  onSlideMenu?: (index: number, x: number, y: number) => void;
  /** Ids de diapositivas con transición propia (se marcan en la grilla). */
  customTransitions?: Record<string, unknown>;
}) {
  const { t } = useI18n();
  if (slides.length === 0) {
    return <p className="py-16 text-center text-sm text-muted">{t("present.noSlides")}</p>;
  }
  return (
    <>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${size}px, 1fr))` }}>
        {slides.map((slide, index) => {
          const isLive = liveIndex === index;
          const isNext = nextIndex === index;
          const color = groupColor(slide.group);
          return (
            <button
              key={slide.id}
              onClick={() => onFire(index)}
              onContextMenu={
                onSlideMenu
                  ? (e) => {
                      e.preventDefault();
                      onSlideMenu(index, e.clientX, e.clientY);
                    }
                  : undefined
              }
              className={cn(
                "lift group relative overflow-hidden rounded-lg text-left shadow-md shadow-black/20 outline-offset-2",
                isLive ? "air-pulse outline outline-[3px] outline-select" : isNext ? "outline outline-2 outline-accent/80" : "outline outline-1 outline-white/5 hover:outline-muted",
              )}
              aria-label={`${slide.label ?? ""} ${slide.lines.join(" ")}`}
              aria-current={isLive ? "true" : undefined}
            >
              <SlideRenderer slide={slide} brand={brand} background={background} stillBackground />
              <div className="flex h-6 items-center justify-between gap-2 px-2 text-[11px] font-semibold text-white" style={{ background: color }}>
                <span className="truncate">{slide.label}</span>
                <span className="flex items-center gap-1 tabular-nums opacity-80">
                  {customTransitions?.[slide.id] && slide.transition?.kind ? (
                    <span className="rounded-sm bg-black/30 px-1 text-[9px] font-bold uppercase tracking-wide" title={t("tr.title")}>
                      {t(`tr.k.${slide.transition.kind}`)}
                    </span>
                  ) : null}
                  {index + 1}
                </span>
              </div>
              {isLive ? (
                <span className="absolute left-1.5 top-1.5 rounded bg-select px-1.5 py-px text-[10px] font-bold tracking-wide text-black">AIRE</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <SizeControl size={size} onSize={onSize} />
    </>
  );
}

function SizeControl({ size, onSize }: { size: number; onSize: (n: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="pointer-events-none sticky bottom-0 mt-3 flex justify-end">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-surface/95 px-2 py-1 shadow-lg">
        <button className="p-1 text-muted hover:text-fg" onClick={() => onSize(Math.max(140, size - 40))} aria-label={`${t("present.size")} −`}>
          <Minus className="size-3.5" />
        </button>
        <input
          type="range"
          min={140}
          max={420}
          step={10}
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
          className="w-24 accent-[var(--accent)]"
          aria-label={t("present.size")}
        />
        <button className="p-1 text-muted hover:text-fg" onClick={() => onSize(Math.min(420, size + 40))} aria-label={`${t("present.size")} +`}>
          <Plus className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
