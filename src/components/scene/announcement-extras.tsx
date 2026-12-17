"use client";

import { LayoutTemplate, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Slider } from "@/components/media/cine-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import type { AnnouncementSlide } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { PlacedSticker, Slide } from "@/lib/live/types";
import { ANNOUNCEMENT_TEMPLATES, slideFromTemplate } from "@/lib/scene/announcement-templates";
import { STICKER_ANIMS, STICKERS } from "@/lib/scene/stickers";
import { uid } from "@/lib/utils";
import { PositionGrid } from "./scene-panel";
import { StickerArt } from "./sticker";

/** Botón + ventana de plantillas worship para anuncios. */
export function AnnouncementTemplatesButton({
  onAdd,
  before,
}: {
  onAdd: (slide: AnnouncementSlide) => void;
  /** Secciones de arriba (diseños libres y plantillas propias). Reciben cómo cerrar la ventana. */
  before?: (close: () => void) => ReactNode;
}) {
  const { t } = useI18n();
  const live = useLive();
  const [open, setOpen] = useState(false);
  const stickerText = (id: string) => (STICKERS.find((s) => s.id === id)?.kind === "text" ? t(`sticker.${id}` as MessageKey) : undefined);
  const build = (id: string) => {
    const tpl = ANNOUNCEMENT_TEMPLATES.find((x) => x.id === id)!;
    return slideFromTemplate(tpl, t(`ann.tpl.${id}.title` as MessageKey), t(`ann.tpl.${id}.body` as MessageKey), stickerText);
  };
  // Vistas previas estables mientras la ventana está abierta.
  const previews = useMemo(
    () =>
      open
        ? ANNOUNCEMENT_TEMPLATES.map((tpl) => {
            const s = build(tpl.id);
            const slide: Slide = { id: `tpl:${tpl.id}`, kind: "announcement", lines: [s.title], subtitle: s.body, layout: "text", background: s.background, stickers: s.stickers };
            return { id: tpl.id, slide };
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se recalcula al abrir o cambiar de idioma
    [open, t],
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex aspect-video w-44 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-accent/50 bg-accent/5 text-[12px] text-accent hover:border-accent hover:bg-accent/10"
        data-testid="ann-templates"
      >
        <LayoutTemplate className="size-5" /> {t("ann.tpl.button")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t("ann.tpl.title")} description={t("ann.tpl.body")} className="max-w-4xl">
          <div className="max-h-[70vh] overflow-y-auto pr-1">
          {before ? before(() => setOpen(false)) : null}
          {before ? <h3 className="label-tech mb-2 mt-5">{t("ann.tpl.quick")}</h3> : null}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previews.map((p) => (
              <button
                key={p.id}
                type="button"
                className="group text-left"
                data-ann-template={p.id}
                onClick={() => {
                  onAdd(build(p.id));
                  setOpen(false);
                }}
              >
                <span className="block overflow-hidden rounded-lg ring-1 ring-white/10 transition group-hover:-translate-y-0.5 group-hover:ring-accent">
                  <SlideRenderer slide={p.slide} brand={live.state.brand} stillBackground />
                </span>
                <span className="mt-1 block text-[12px] text-muted group-hover:text-fg">{t(`ann.tpl.${p.id}.name` as MessageKey)}</span>
              </button>
            ))}
          </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Stickers de una diapositiva de anuncio. */
export function AnnouncementStickers({ value, onChange }: { value: PlacedSticker[]; onChange: (next: PlacedSticker[]) => void }) {
  const { t } = useI18n();
  const [picking, setPicking] = useState(false);
  const patch = (id: string, p: Partial<PlacedSticker>) => onChange(value.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <div data-testid="ann-stickers">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium">{t("ann.stickers")}</span>
        <Button size="sm" variant="ghost" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
          {picking ? <X /> : null} {picking ? t("common.close") : t("common.add")}
        </Button>
      </div>
      {picking ? (
        <div className="mb-2 grid grid-cols-6 gap-1.5 rounded-lg bg-surface-2/50 p-1.5">
          {STICKERS.map((s) => (
            <button
              key={s.id}
              type="button"
              title={t(`sticker.${s.id}` as MessageKey)}
              aria-label={t(`sticker.${s.id}` as MessageKey)}
              className="press flex aspect-square items-center justify-center rounded-md p-1 hover:bg-surface-2"
              onClick={() => {
                onChange([...value, { id: uid(), sticker: s.id, pos: value.length ? 0 : 2, scale: 1, anim: "float" as const, text: s.kind === "text" ? t(`sticker.${s.id}` as MessageKey) : undefined }].slice(-4));
                setPicking(false);
              }}
            >
              {s.kind === "text" ? <StickerArt def={s} text={t(`sticker.${s.id}` as MessageKey)} style={{ fontSize: 8 }} /> : <StickerArt def={s} className="size-full" />}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="space-y-1.5">
        {value.map((p) => {
          const def = STICKERS.find((s) => s.id === p.sticker);
          if (!def) return null;
          return (
            <li key={p.id} className="flex items-center gap-2 rounded-lg border border-border p-1.5">
              <span className="flex size-9 shrink-0 items-center justify-center">
                {def.kind === "text" ? <StickerArt def={def} text={p.text} style={{ fontSize: 7 }} /> : <StickerArt def={def} className="size-8" />}
              </span>
              <PositionGrid value={p.pos} onChange={(pos) => patch(p.id, { pos })} />
              <div className="min-w-0 flex-1 space-y-1">
                <Slider label={t("sticker.size")} value={p.scale} min={0.5} max={2} step={0.1} onChange={(v) => patch(p.id, { scale: v })} format={(v) => `${Math.round(v * 100)}%`} />
                <Select aria-label={t("sticker.anim")} className="h-7 py-0 text-[11px]" value={p.anim} onChange={(e) => patch(p.id, { anim: e.target.value as PlacedSticker["anim"] })}>
                  {STICKER_ANIMS.map((a) => (
                    <option key={a} value={a}>
                      {t(`sticker.anim.${a}` as MessageKey)}
                    </option>
                  ))}
                </Select>
              </div>
              <button type="button" aria-label={t("a11y.remove")} className="self-start text-muted hover:text-live" onClick={() => onChange(value.filter((x) => x.id !== p.id))}>
                <X className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
