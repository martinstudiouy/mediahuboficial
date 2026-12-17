"use client";

import { LimitCrown } from "@/components/app-shell/plan-crown";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { canAdd } from "@/lib/plans";
import { Megaphone, PenTool, Play, Plus, Square, Trash2, Undo2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import type { AnnouncementDeck, AnnouncementSlide } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { AnnouncementStickers, AnnouncementTemplatesButton } from "@/components/scene/announcement-extras";
import { GRADIENTS, gradientBackground } from "@/lib/scene/backgrounds";
import { useLive } from "@/lib/live/live-provider";
import type { Background } from "@/lib/live/types";
import {
  addMediaFile,
  createDeck,
  deckToSlides,
  deleteDeck,
  newAnnouncementSlide,
  updateDeck,
  updateDeckSlides,
  getDeck,
  useDecks,
  useLoops,
  useMediaList,
  useMediaUrl,
} from "@/lib/media/store";
import { cn } from "@/lib/utils";
import { DesignEditor } from "@/components/design/design-editor";
import { CanvaImportButton, DesignTemplateSections, SaveTemplateButton } from "@/components/design/design-tools";
import { designTitle, newText, slideToDesign } from "@/lib/design/ops";
import type { Design } from "@/lib/design/types";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

function Thumb({ id }: { id: string }) {
  const url = useMediaUrl(id, "thumb");
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null;
}

function DeckEditor({ deck }: { deck: AnnouncementDeck }) {
  const { t } = useI18n();
  const toast = useToast();
  const live = useLive();
  const { current } = useWorkspace();
  const wsId = current!.id;
  const media = useMediaList(wsId);
  const loops = useLoops(wsId);
  const [selected, setSelected] = useState(deck.slides[0]?.id ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const slides = deckToSlides(deck);
  const slide = deck.slides.find((s) => s.id === selected) ?? deck.slides[0];
  const index = deck.slides.findIndex((s) => s.id === slide?.id);
  const playing = live.state.rotation?.deckId === deck.id;

  const patchSlide = (p: Partial<AnnouncementSlide>) => {
    const slideId = slide.id;
    void updateDeckSlides(deck.id, (all) => all.map((s) => (s.id === slideId ? { ...s, ...p } : s)));
  };

  // Diapositiva nueva: lienzo libre con un título para empezar.
  const addSlide = () => {
    const title = newText("title", t("design.default.title"));
    const s = { ...newAnnouncementSlide(), title: title.text ?? "", design: [title] };
    void updateDeckSlides(deck.id, (all) => [...all, s]);
    setSelected(s.id);
  };

  const addSlides = (list: AnnouncementSlide[]) => {
    if (!list.length) return;
    void updateDeckSlides(deck.id, (all) => [...all, ...list]);
    setSelected(list[0].id);
  };

  const setDesign = (design: Design) => patchSlide({ design, title: designTitle(design) });

  const removeSlide = (id: string) => {
    const rest = deck.slides.filter((s) => s.id !== id);
    void updateDeckSlides(deck.id, (all) => all.filter((s) => s.id !== id));
    setSelected(rest[0]?.id ?? null);
  };

  // Arranca con lo último guardado, no con lo que la vista mostraba hace un instante.
  const play = async () => {
    const fresh = (await getDeck(deck.id)) ?? deck;
    live.startRotation({ id: fresh.id, name: fresh.name, intervalSec: fresh.interval_sec }, deckToSlides(fresh));
  };

  const images = (media ?? []).filter((m) => m.type === "image");
  const bgOptions: Array<{ key: string; label: string; bg: Background | null }> = [
    { key: "live", label: t("ann.useLive"), bg: null },
    { key: "black", label: t("ann.black"), bg: { kind: "color", id: "color-black", name: t("ann.black"), color: "#000000" } },
    ...GRADIENTS.map((g) => ({ key: `grad:${g.id}`, label: `◐ ${t(`grad.${g.id}` as MessageKey)}`, bg: gradientBackground(g, t(`grad.${g.id}` as MessageKey)) as Background })),
    ...(loops ?? []).map((l) => ({ key: l.id, label: l.name, bg: { kind: "loop" as const, id: l.id, name: l.name, loop: l.config } })),
    ...(media ?? []).map((m) => ({ key: m.id, label: m.name, bg: { kind: "media" as const, id: m.id, name: m.name, mediaType: m.type } })),
  ];
  // Fondo puesto por una plantilla (degradé o loop de la galería) que no está en la lista.
  if (slide?.background && !bgOptions.some((o) => o.bg?.id === slide.background!.id)) {
    bgOptions.push({ key: slide.background.id, label: slide.background.name, bg: slide.background });
  }

  const bgControl = slide ? (
    <div>
              <Label htmlFor="ann-bg">{t("ann.slideBg")}</Label>
              <div className="flex items-center gap-2">
                <Select
                  id="ann-bg"
                  value={slide.background?.id ?? "live"}
                  onChange={(e) => patchSlide({ background: bgOptions.find((o) => o.key === e.target.value || o.bg?.id === e.target.value)?.bg ?? null })}
                >
                  {bgOptions.map((o) => (
                    <option key={o.key} value={o.bg?.id ?? "live"}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                {slide.background?.kind === "loop" ? (
                  <span className="block aspect-video w-20 shrink-0 overflow-hidden rounded">
                    <LoopCanvas config={slide.background.loop} still maxWidth={160} />
                  </span>
                ) : slide.background?.kind === "color" ? (
                  <span className="block aspect-video w-20 shrink-0 rounded" style={{ background: slide.background.color }} />
                ) : null}
              </div>
            </div>
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-4">
        <div className="min-w-56 flex-1">
          <Label htmlFor="deck-name">{t("media.name")}</Label>
          <Input id="deck-name" key={deck.id} defaultValue={deck.name} onBlur={(e) => e.target.value !== deck.name && void updateDeck(deck.id, { name: e.target.value })} />
        </div>
        <div className="w-44">
          <Label htmlFor="deck-int">{t("ann.interval")}</Label>
          <Input
            id="deck-int"
            type="number"
            min={2}
            max={120}
            value={deck.interval_sec}
            onChange={(e) => void updateDeck(deck.id, { interval_sec: Math.max(2, Math.min(120, Number(e.target.value) || 8)) })}
          />
        </div>
        <Button
          variant={playing ? "live" : "primary"}
          onClick={() => (playing ? live.stopRotation() : void play())}
          disabled={slides.length === 0}
        >
          {playing ? <Square /> : <Play />} {playing ? t("ann.stop") : t("ann.play")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (playing) live.stopRotation();
            void deleteDeck(deck.id);
          }}
          aria-label={t("ann.deleteDeck")}
          title={t("ann.deleteDeck")}
        >
          <Trash2 />
        </Button>
      </div>

      {/* Tira de diapositivas */}
      <div className="flex shrink-0 gap-3 overflow-x-auto border-b border-border bg-surface px-5 py-3">
        {slides.map((s, i) => (
          <button
            key={s.id}
            onClick={() => setSelected(deck.slides[i].id)}
            className={cn(
              "w-44 shrink-0 text-left",
            )}
          >
            <div
              className={cn(
                "overflow-hidden rounded-md",
                deck.slides[i].id === slide?.id ? "outline outline-2 outline-offset-2 outline-accent" : "outline outline-1 outline-white/5 hover:outline-muted",
                playing && live.state.rotation?.index === i && "outline-select",
              )}
            >
              <SlideRenderer slide={s} brand={live.state.brand} background={live.state.background} stillBackground />
            </div>
            <span className="mt-1 flex items-center justify-between text-[12px] text-muted">
              <span className="truncate">{deck.slides[i].title || t("common.untitled")}</span>
              <span className="tabular-nums">{i + 1}</span>
            </span>
          </button>
        ))}
        <AnnouncementTemplatesButton
          onAdd={(ns) => {
            void updateDeckSlides(deck.id, (all) => [...all, ns]);
            setSelected(ns.id);
          }}
          before={(close) => <DesignTemplateSections workspaceId={wsId} onAdd={(ns) => addSlides([ns])} close={close} />}
        />
        <CanvaImportButton workspaceId={wsId} onAdd={addSlides} />
        <button onClick={addSlide} className="flex aspect-video w-44 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border text-[12px] text-muted hover:border-muted hover:text-fg">
          <Plus className="size-5" /> {t("ann.addSlide")}
        </button>
      </div>

      {slide?.design ? (
        <DesignEditor
          key={slide.id}
          value={slide.design}
          onChange={setDesign}
          brand={live.state.brand}
          backdrop={<SlideRenderer slide={{ ...slides[index], design: [] }} brand={live.state.brand} background={live.state.background} />}
          images={images.map((m) => ({ id: m.id, name: m.name }))}
          onUpload={async (f) => {
            try {
              return (await addMediaFile(wsId, f)).id;
            } catch {
              toast(t("media.unsupported"));
              return null;
            }
          }}
          toolbarExtra={<SaveTemplateButton workspaceId={wsId} design={slide.design} background={slide.background} defaultName={designTitle(slide.design) || deck.name} />}
          panelExtra={
            <section className="space-y-3 rounded-xl border border-border bg-surface p-3">
              {bgControl}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={() => patchSlide({ design: undefined })} data-testid="back-to-quick" title={t("design.backToQuickHint")}>
                  <Undo2 /> {t("design.backToQuick")}
                </Button>
                {deck.slides.length > 1 ? (
                  <Button variant="danger" size="sm" onClick={() => removeSlide(slide.id)}>
                    <Trash2 /> {t("common.delete")}
                  </Button>
                ) : null}
              </div>
            </section>
          }
        />
      ) : slide ? (
        <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="self-start overflow-hidden rounded-xl shadow-xl shadow-black/40">
            <SlideRenderer slide={slides[index]} brand={live.state.brand} background={live.state.background} />
          </div>
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setDesign(slideToDesign(slide))}
              className="press flex w-full items-center gap-3 rounded-xl bg-gradient-to-r from-accent to-[#A996FF] px-4 py-3 text-left text-white shadow-lg shadow-accent/20 transition hover:brightness-110"
              data-testid="open-canvas"
            >
              <PenTool className="size-5 shrink-0" />
              <span>
                <span className="block text-sm font-semibold">{t("design.openCanvas")}</span>
                <span className="block text-[12px] opacity-85">{t("design.openCanvasHint")}</span>
              </span>
            </button>
            <div>
              <Label htmlFor="ann-title">{t("ann.headline")}</Label>
              <Input id="ann-title" key={`${slide.id}-t`} defaultValue={slide.title} onChange={(e) => patchSlide({ title: e.target.value })} placeholder={t("ph.annTitle")} />
            </div>
            <div>
              <Label htmlFor="ann-body">{t("ann.body")}</Label>
              <Textarea id="ann-body" key={`${slide.id}-b`} defaultValue={slide.body} onChange={(e) => patchSlide({ body: e.target.value })} placeholder={t("ph.annBody")} />
            </div>
            <div>
              <Label>{t("ann.layout")}</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["text", "split", "image"] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => patchSlide({ layout: l })}
                    className={cn("h-9 rounded-md text-[12px]", slide.layout === l ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg")}
                  >
                    {t(`ann.layout.${l}`)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label className="mb-0">{t("ann.image")}</Label>
                <button className="flex items-center gap-1 text-[12px] text-muted hover:text-fg" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-3.5" /> {t("common.add")}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      const rec = await addMediaFile(wsId, f);
                      patchSlide({ media_id: rec.id, layout: slide.layout === "text" ? "split" : slide.layout });
                    } catch {
                      toast(t("media.unsupported"));
                    }
                  }}
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={() => patchSlide({ media_id: null })}
                  className={cn("aspect-video rounded-md text-[10px]", !slide.media_id ? "bg-accent/20 text-fg ring-2 ring-accent" : "bg-surface-2 text-muted")}
                >
                  {t("ann.noImage")}
                </button>
                {images.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => patchSlide({ media_id: m.id, layout: slide.layout === "text" ? "split" : slide.layout })}
                    className={cn("aspect-video overflow-hidden rounded-md", slide.media_id === m.id ? "outline outline-2 outline-accent" : "outline outline-1 outline-white/5")}
                    title={m.name}
                  >
                    <Thumb id={m.id} />
                  </button>
                ))}
              </div>
            </div>
            {bgControl}
            <AnnouncementStickers value={slide.stickers ?? []} onChange={(stickers) => patchSlide({ stickers })} />
            {deck.slides.length > 1 ? (
              <Button variant="danger" size="sm" onClick={() => removeSlide(slide.id)}>
                <Trash2 /> {t("common.delete")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AnnouncementsPage() {
  const { t } = useI18n();
  const { current, plan } = useWorkspace();
  const wsId = current!.id;
  const decks = useDecks(wsId);
  const canNewDeck = canAdd(plan, "decks", (decks ?? []).length);
  const [limitHit, setLimitHit] = useState(false);
  const live = useLive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Recién creada: se muestra al instante aunque la consulta en vivo todavía no la traiga,
  // así no se edita por error la rotación anterior.
  const [created, setCreated] = useState<AnnouncementDeck | null>(null);
  const deck =
    (decks ?? []).find((d) => d.id === selectedId) ??
    (created && created.id === selectedId ? created : undefined) ??
    decks?.[0];

  const create = async () => {
    if (!canNewDeck) return setLimitHit(true);
    const d = await createDeck(wsId, (decks ?? []).length === 0 ? t("ann.defaultDeck") : t("ann.newDeck"));
    setCreated(d);
    setSelectedId(d.id);
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-[260px_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="flex min-h-0 flex-col border-border bg-surface lg:border-r">
        <div className="border-b border-border p-4">
          <h1 className="font-display text-2xl leading-tight">{t("ann.title")}</h1>
          <p className="mt-2 text-[13px] text-muted">{t("ann.subtitle")}</p>
          <Button variant="primary" size="sm" className="mt-3 w-full" onClick={() => void create()} data-testid="new-deck">
            <Plus /> {t("ann.newDeck")}
            {canNewDeck ? null : <LimitCrown plan={plan} size="xs" />}
          </Button>
          {limitHit && !canNewDeck ? <UpgradeNotice kind="decks" plan={plan} className="mt-3" /> : null}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {(decks ?? []).map((d) => (
            <li key={d.id}>
              <button
                onClick={() => setSelectedId(d.id)}
                className={cn("flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm", deck?.id === d.id ? "bg-accent text-white" : "hover:bg-surface-2")}
              >
                <Megaphone className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{d.name}</span>
                {live.state.rotation?.deckId === d.id ? <span className="tally-blink size-2 rounded-full bg-live" /> : null}
                <span className="text-[11px] text-muted">{d.slides.length}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className="flex min-h-0 flex-col">
        {deck ? (
          <DeckEditor key={deck.id} deck={deck} />
        ) : (
          <EmptyState icon={<Megaphone />} title={t("ann.empty")}>
            <Button variant="primary" onClick={() => void create()}>
              <Plus /> {t("ann.newDeck")}
            </Button>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
