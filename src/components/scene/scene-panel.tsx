"use client";

import { Captions, Layers, Pause, Play, Plus, Square, Sticker as StickerIcon, Timer, Trash2, Wallpaper, X } from "lucide-react";
import { useMemo, useState } from "react";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { Slider } from "@/components/media/cine-editor";
import { FeatureCrown, UpsellDialog } from "@/components/app-shell/plan-crown";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { Background, OverlayBlend, PlacedSticker } from "@/lib/live/types";
import { GALLERY, GALLERY_CATEGORIES, type GalleryCategory } from "@/lib/loops/gallery";
import { hasFeature } from "@/lib/plans";
import { addOverlay, baseOf, GRADIENTS, gradientBackground, OVERLAY_IDS, overlayLayer, updateOverlays } from "@/lib/scene/backgrounds";
import { COUNTDOWN_TEMPLATES, countdownRemaining, formatClock, secondsUntil } from "@/lib/scene/countdown";
import { STICKER_ANIMS, STICKER_CATEGORIES, STICKERS, type StickerCategory } from "@/lib/scene/stickers";
import { cn, uid } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";
import { CountdownView } from "./countdown-view";
import { LowerThirdSegment } from "./lower-third-panel";
import { StickerArt } from "./sticker";
import { useNow } from "@/components/presenter/output-panel";

type Segment = "backgrounds" | "countdown" | "stickers" | "props";

/** Pestaña "Escena" de la cabina: fondos listos, capas, cuentas regresivas y stickers. */
export function ScenePanel() {
  const { t } = useI18n();
  const [seg, setSeg] = useState<Segment>(() => (typeof window !== "undefined" ? ((localStorage.getItem("mediahub-scene-seg") as Segment | null) ?? "backgrounds") : "backgrounds"));
  const pick = (s: Segment) => {
    setSeg(s);
    localStorage.setItem("mediahub-scene-seg", s);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="scene-panel">
      <div className="flex flex-wrap gap-1 px-2 pt-2" role="tablist" aria-label={t("scene.title")}>
        {(["backgrounds", "countdown", "stickers", "props"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={seg === s}
            onClick={() => pick(s)}
            className={cn(
              "press flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] [&_svg]:size-3.5",
              seg === s ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg",
            )}
          >
            {s === "backgrounds" ? <Wallpaper /> : s === "countdown" ? <Timer /> : s === "stickers" ? <StickerIcon /> : <Captions />}
            {t(`scene.${s}`)}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {seg === "backgrounds" ? <BackgroundsSegment /> : seg === "countdown" ? <CountdownSegment /> : seg === "stickers" ? <StickersSegment /> : <LowerThirdSegment />}
      </div>
    </div>
  );
}

function Heading({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-1.5 mt-3 flex items-center justify-between first:mt-1">
      <h3 className="label-tech flex items-center gap-1.5">{children}</h3>
      {right}
    </div>
  );
}

// ───────────────────────────── Fondos ─────────────────────────────

function BackgroundsSegment() {
  const { t } = useI18n();
  const live = useLive();
  const { plan } = useWorkspace();
  const [cat, setCat] = useState<GalleryCategory>("worship");
  const [upsell, setUpsell] = useState(false);
  const bg = live.state.background;
  const base = baseOf(bg);
  const canLayers = hasFeature(plan, "loops_layers");

  /** Cambia el fondo base y conserva las animaciones que estén encima. */
  const setBase = (next: Exclude<Background, { kind: "layers" }>) => {
    if (base?.id === next.id) return live.setBackground(null);
    if (bg?.kind === "layers") live.setBackground(updateOverlays({ ...bg, base: next }, bg.overlays));
    else live.setBackground(next);
  };
  const overlays = bg?.kind === "layers" ? bg.overlays : [];
  const presets = useMemo(() => GALLERY.filter((g) => g.category === cat), [cat]);

  return (
    <div data-testid="scene-backgrounds">
      <Heading>{t("scene.gradients")}</Heading>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5">
        {GRADIENTS.map((g) => {
          const name = t(`grad.${g.id}` as MessageKey);
          const on = base?.id === `grad:${g.id}`;
          return (
            <button
              key={g.id}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={on}
              onClick={() => setBase(gradientBackground(g, name))}
              className={cn("press aspect-video rounded-md ring-1 transition", on ? "ring-2 ring-live" : "ring-white/10 hover:ring-muted")}
              style={{ background: g.css }}
              data-gradient={g.id}
            />
          );
        })}
      </div>

      <Heading
        right={
          <Select aria-label={t("scene.category")} className="h-7 w-auto py-0 text-[12px]" value={cat} onChange={(e) => setCat(e.target.value as GalleryCategory)}>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`cine.cat.${c}` as MessageKey)}
              </option>
            ))}
          </Select>
        }
      >
        {t("scene.animated")}
      </Heading>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-1.5">
        {presets.map((g) => {
          const name = t(`cine.p.${g.id}` as MessageKey);
          const on = base?.id === `gallery:${g.id}`;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setBase({ kind: "loop", id: `gallery:${g.id}`, name, loop: g.config })}
              aria-pressed={on}
              className="group text-left"
              data-preset={g.id}
            >
              <span className={cn("relative block aspect-video overflow-hidden rounded-md ring-1 transition", on ? "ring-2 ring-live" : "ring-white/10 group-hover:ring-muted")}>
                <LoopCanvas config={g.config} still={!on} maxWidth={220} className="absolute inset-0" />
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted group-hover:text-fg">{name}</span>
            </button>
          );
        })}
      </div>

      <Heading right={<FeatureCrown feature="loops_layers" size="xs" />}>
        <Layers className="size-3.5" /> {t("scene.overlays")}
      </Heading>
      <p className="mb-1.5 text-[11px] text-muted">{t("scene.overlaysHint")}</p>
      <div className="flex flex-wrap gap-1.5" data-testid="overlay-picker">
        {OVERLAY_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (!canLayers) return setUpsell(true);
              const name = t(`ov.${id}` as MessageKey);
              const fallback = gradientBackground(GRADIENTS[12], t("grad.midnight"));
              live.setBackground(addOverlay(bg, overlayLayer(id, name), fallback));
            }}
            className="press flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[12px] text-fg/85 hover:border-accent hover:text-fg"
            data-overlay={id}
          >
            <Plus className="size-3" /> {t(`ov.${id}` as MessageKey)}
          </button>
        ))}
      </div>
      {overlays.length ? (
        <ul className="mt-2 space-y-2" data-testid="overlay-list">
          {overlays.map((o) => (
            <li key={o.id} className="rounded-lg border border-border bg-surface-2/60 p-2">
              <div className="mb-1.5 flex items-center gap-2">
                <span className="flex-1 truncate text-[12px] text-fg">{o.name}</span>
                <Select
                  aria-label={t("scene.blend")}
                  className="h-7 w-auto py-0 text-[11px]"
                  value={o.blend}
                  onChange={(e) => live.setBackground(updateOverlays(bg!, overlays.map((x) => (x.id === o.id ? { ...x, blend: e.target.value as OverlayBlend } : x))))}
                >
                  {(["screen", "lighten", "overlay", "soft-light", "normal"] as const).map((b) => (
                    <option key={b} value={b}>
                      {t(`blend.${b}` as MessageKey)}
                    </option>
                  ))}
                </Select>
                <button type="button" aria-label={t("a11y.remove")} className="text-muted hover:text-live" onClick={() => live.setBackground(updateOverlays(bg!, overlays.filter((x) => x.id !== o.id)))}>
                  <X className="size-4" />
                </button>
              </div>
              <Slider
                label={t("scene.opacity")}
                value={o.opacity}
                min={0.1}
                max={1}
                step={0.05}
                onChange={(v) => live.setBackground(updateOverlays(bg!, overlays.map((x) => (x.id === o.id ? { ...x, opacity: v } : x))))}
                format={(v) => `${Math.round(v * 100)}%`}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <UpsellDialog tier="premium" open={upsell} onOpenChange={setUpsell} />
    </div>
  );
}

// ───────────────────────────── Cuentas regresivas ─────────────────────────────

function CountdownSegment() {
  const { t } = useI18n();
  const live = useLive();
  const now = useNow(250);
  const c = live.state.countdown;
  const [template, setTemplate] = useState(c?.template ?? "worship");
  const [mode, setMode] = useState<"duration" | "until">("duration");
  const [duration, setDuration] = useState("5:00");
  const [until, setUntil] = useState("10:30");
  const [title, setTitle] = useState(() => t("cd.defaultTitle"));
  const [doneText, setDoneText] = useState(() => t("cd.defaultDone"));
  const [error, setError] = useState(false);

  const seconds = (): number | null => {
    if (mode === "until") return secondsUntil(until);
    const m = duration.trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2] ?? 0);
  };
  const start = () => {
    const s = seconds();
    if (!s) return setError(true);
    setError(false);
    live.startCountdown({ seconds: s, template, title: title.trim(), doneText: doneText.trim() });
  };
  const choose = (id: string) => {
    setTemplate(id);
    if (c) live.updateCountdown({ template: id });
  };
  const sample = { template: "", title: title || t("cd.defaultTitle"), doneText: "", durationSec: 300, endsAt: null, remainingSec: 272 };

  return (
    <div data-testid="scene-countdown">
      <Heading>{t("scene.templates")}</Heading>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1.5">
        {COUNTDOWN_TEMPLATES.map((tpl) => (
          <button key={tpl.id} type="button" onClick={() => choose(tpl.id)} aria-pressed={template === tpl.id} className="group text-left" data-countdown-template={tpl.id}>
            <span
              className={cn(
                "relative block aspect-video overflow-hidden rounded-md bg-[linear-gradient(160deg,#1E1C2A,#0B0A10)] ring-1 [container-type:size]",
                template === tpl.id ? "ring-2 ring-accent" : "ring-white/10 group-hover:ring-muted",
              )}
            >
              <CountdownView countdown={{ ...sample, template: tpl.id }} brand={live.state.brand} still />
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-muted group-hover:text-fg">{t(`cd.t.${tpl.id}` as MessageKey)}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2 rounded-lg border border-border bg-surface-2/50 p-2.5">
        <div className="flex gap-1">
          {(["duration", "until"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("press rounded-full px-2.5 py-1 text-[12px]", mode === m ? "bg-accent/20 text-fg ring-1 ring-accent" : "text-muted hover:text-fg")}>
              {t(`cd.mode.${m}`)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[auto_1fr] items-center gap-2">
          {mode === "duration" ? (
            <Input aria-label={t("cd.duration")} value={duration} onChange={(e) => setDuration(e.target.value)} className="h-8 w-20 text-center font-mono" />
          ) : (
            <Input aria-label={t("cd.until")} type="time" value={until} onChange={(e) => setUntil(e.target.value)} className="h-8 w-28 font-mono" />
          )}
          <Input aria-label={t("cd.title")} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("cd.title")} className="h-8 text-[13px]" />
          <span className="text-[11px] text-muted">{t("cd.done")}</span>
          <Input aria-label={t("cd.done")} value={doneText} onChange={(e) => setDoneText(e.target.value)} className="h-8 text-[13px]" />
        </div>
        {error ? <p className="text-[12px] text-live">{t("cd.invalid")}</p> : null}
        <div className="flex items-center gap-1.5">
          {c ? (
            <>
              <span className="mr-auto font-mono text-xl tabular-nums text-fg" data-testid="countdown-left">
                {formatClock(countdownRemaining(c, now))}
              </span>
              {c.endsAt !== null ? (
                <Button size="sm" onClick={live.pauseCountdown}>
                  <Pause /> {t("present.pause")}
                </Button>
              ) : (
                <Button size="sm" onClick={live.resumeCountdown}>
                  <Play /> {t("present.resume")}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => live.updateCountdown({ title: title.trim(), doneText: doneText.trim() })}>
                {t("cd.update")}
              </Button>
              <Button size="sm" variant="danger" onClick={live.stopCountdown}>
                <Square /> {t("cd.stop")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="primary" className="ml-auto" onClick={start}>
              <Play /> {t("cd.start")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── Stickers ─────────────────────────────

const CORNERS = [2, 0, 8, 6, 1, 7, 3, 5, 4];

function StickersSegment() {
  const { t } = useI18n();
  const live = useLive();
  const [cat, setCat] = useState<StickerCategory | "all">("all");
  const placed = live.state.stickers;
  const list = cat === "all" ? STICKERS : STICKERS.filter((s) => s.category === cat);

  const add = (id: string) => {
    const used = new Set(placed.map((p) => p.pos));
    const pos = CORNERS.find((p) => !used.has(p)) ?? 2;
    const def = STICKERS.find((s) => s.id === id)!;
    const next: PlacedSticker = { id: uid(), sticker: id, pos, scale: 1, anim: "float", text: def.kind === "text" ? t(`sticker.${id}` as MessageKey) : undefined };
    live.setStickers([...placed, next].slice(-6));
  };
  const patch = (id: string, p: Partial<PlacedSticker>) => live.setStickers(placed.map((x) => (x.id === id ? { ...x, ...p } : x)));

  return (
    <div data-testid="scene-stickers">
      <div className="mb-2 flex flex-wrap gap-1">
        {(["all", ...STICKER_CATEGORIES] as const).map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={cn("press rounded-full px-2.5 py-0.5 text-[11px]", cat === c ? "bg-accent/20 text-fg ring-1 ring-accent" : "text-muted hover:text-fg")}>
            {t(`sticker.cat.${c}` as MessageKey)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
        {list.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => add(s.id)}
            title={t(`sticker.${s.id}` as MessageKey)}
            aria-label={t(`sticker.${s.id}` as MessageKey)}
            className="press flex aspect-square items-center justify-center rounded-lg bg-surface-2/60 p-1.5 ring-1 ring-white/5 transition hover:-translate-y-0.5 hover:ring-accent"
            data-sticker-pick={s.id}
          >
            {s.kind === "text" ? <StickerArt def={s} text={t(`sticker.${s.id}` as MessageKey)} style={{ fontSize: 10 }} /> : <StickerArt def={s} className="size-full" />}
          </button>
        ))}
      </div>

      {placed.length ? (
        <>
          <Heading
            right={
              <button type="button" onClick={() => live.setStickers([])} className="flex items-center gap-1 text-[11px] text-muted hover:text-live">
                <Trash2 className="size-3" /> {t("sticker.clear")}
              </button>
            }
          >
            {t("sticker.onScreen")}
          </Heading>
          <ul className="space-y-2" data-testid="placed-stickers">
            {placed.map((p) => {
              const def = STICKERS.find((s) => s.id === p.sticker);
              if (!def) return null;
              return (
                <li key={p.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/50 p-2">
                  <span className="flex size-10 shrink-0 items-center justify-center">
                    {def.kind === "text" ? <StickerArt def={def} text={p.text} style={{ fontSize: 8 }} /> : <StickerArt def={def} className="size-9" />}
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
                  <button type="button" aria-label={t("a11y.remove")} className="self-start text-muted hover:text-live" onClick={() => live.setStickers(placed.filter((x) => x.id !== p.id))}>
                    <X className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-center text-[12px] text-muted">{t("sticker.hint")}</p>
      )}
    </div>
  );
}

/** Selector de posición 3×3. */
export function PositionGrid({ value, onChange }: { value: number; onChange: (pos: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="grid shrink-0 grid-cols-3 gap-0.5 rounded-md bg-bg p-0.5" role="radiogroup" aria-label={t("sticker.position")}>
      {Array.from({ length: 9 }, (_, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${t("sticker.position")} ${i + 1}`}
          onClick={() => onChange(i)}
          className={cn("size-3.5 rounded-[3px]", value === i ? "bg-accent" : "bg-surface-2 hover:bg-muted/40")}
        />
      ))}
    </div>
  );
}
