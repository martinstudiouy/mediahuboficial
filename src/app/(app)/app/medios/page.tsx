"use client";

import { CrownBadge } from "@/components/app-shell/plan-crown";
import { Clapperboard, CloudUpload, Download, Film, Image as ImageIcon, Plus, Radio, Save, Shuffle, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { CineEditor, Slider } from "@/components/media/cine-editor";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useBrandKit } from "@/lib/brand/store";
import { useToast } from "@/components/ui/toast";
import type { LoopRecord } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { applyBrandColors, isCinematic, newLayer, normalizeLoop, DEFAULT_CAMERA, DEFAULT_FINISH } from "@/lib/loops/cine";
import { canExportVideo, exportLoop, EXPORT_SIZES } from "@/lib/loops/export";
import { GALLERY, GALLERY_CATEGORIES, type GalleryCategory } from "@/lib/loops/gallery";
import { hasWebGL2 } from "@/lib/loops/gl-renderer";
import { DEFAULT_LOOP, PALETTES, PRESETS, type LoopConfig } from "@/lib/loops/presets";
import { addMediaFile, deleteLoop, deleteMedia, saveLoop, seedLoops, useLoops, useMediaList, useMediaUrl } from "@/lib/media/store";
import { cn } from "@/lib/utils";
import { hasFeature } from "@/lib/plans";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

function MediaThumb({ id }: { id: string }) {
  const url = useMediaUrl(id, "thumb");
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null;
}

export default function MediaPage() {
  const { t } = useI18n();
  const toast = useToast();
  const live = useLive();
  const { current, canOperate, plan } = useWorkspace();
  const wsId = current!.id;
  const loops = useLoops(wsId);
  const media = useMediaList(wsId);
  const [editing, setEditing] = useState<LoopRecord | null>(null);
  const [config, setConfig] = useState<LoopConfig>(DEFAULT_LOOP);
  const [name, setName] = useState("");
  const [lyrics, setLyrics] = useState(true);
  const [exporting, setExporting] = useState<number | null>(null);
  const [exportSize, setExportSize] = useState<keyof typeof EXPORT_SIZES>("1080p");
  const [exportFps, setExportFps] = useState<30 | 60>(30);
  const abortRef = useRef<AbortController | null>(null);
  const [tab, setTab] = useState<GalleryCategory | "classic">("worship");
  const [activeLayer, setActiveLayer] = useState(0);
  const [perfScale, setPerfScale] = useState(1);
  const [webgl] = useState(() => typeof window === "undefined" || hasWebGL2());
  const brand = useBrandKit(wsId);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canCine = hasFeature(plan, "loops_cinematic");
  const canLayers = hasFeature(plan, "loops_layers");
  const can4k = hasFeature(plan, "loop_export_4k");
  const cine = isCinematic(config) ? (normalizeLoop(config) as LoopConfig & { cine: NonNullable<LoopConfig["cine"]> }) : null;
  const locked = !!cine && (!canCine || (cine.cine.layers.length > 1 && !canLayers));

  useEffect(() => {
    void seedLoops(wsId);
  }, [wsId]);

  const patch = (p: Partial<LoopConfig>) => setConfig((c) => ({ ...c, ...p }));
  const load = (l: LoopRecord) => {
    setEditing(l);
    setConfig(l.config);
    setName(l.name);
    setActiveLayer(0);
    if (l.config.cine) setTab((tb) => (tb === "classic" ? "worship" : tb));
  };
  const loopLabel = (c: LoopConfig) => (c.cine ? t(`cine.style.${normalizeLoop(c).cine!.layers[0].style}` as MessageKey) : t(`media.preset.${c.preset}` as MessageKey));

  const save = async (asNew: boolean) => {
    const rec = await saveLoop(wsId, name.trim() || loopLabel(config), cine ?? config, asNew ? undefined : editing?.id);
    setEditing(rec);
    setName(rec.name);
    toast(t("media.saved"));
    return rec;
  };

  const sendLive = async () => {
    const rec = editing ?? (await save(true));
    live.setBackground({ kind: "loop", id: rec.id, name: rec.name, loop: cine ?? config });
  };

  const exportVideo = async () => {
    if (!canExportVideo()) return toast(t("media.exportUnsupported"));
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExporting(0);
    try {
      const { blob, ext } = await exportLoop(config, { ...EXPORT_SIZES[exportSize], fps: exportFps }, setExporting, ctrl.signal);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${(name || loopLabel(config)).replace(/[^\w-]+/g, "-")}-${exportSize}-${exportFps}fps.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast(t(ext === "mp4" ? "cine.exportedMp4" : "media.exported"));
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast(t("cine.exportFailed", { error: (e as Error).message }));
    } finally {
      abortRef.current = null;
      setExporting(null);
    }
  };

  const brandColors = () => {
    setConfig((c) => applyBrandColors(c, brand.palette));
    toast(t("cine.brandApplied"));
  };

  const startCine = () => {
    setEditing(null);
    setName("");
    setActiveLayer(0);
    setConfig({ ...config, period: Math.max(config.period, 12), cine: { version: 1, speed: 1, layers: [newLayer("mesh", config.colors, { seed: Math.floor(Math.random() * 1e6) })], finish: DEFAULT_FINISH, camera: DEFAULT_CAMERA } });
  };

  const upload = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      try {
        await addMediaFile(wsId, file);
        toast(t("media.uploaded"));
      } catch (e) {
        toast(t((e as Error).message === "TOO_BIG" ? "media.tooBig" : "media.unsupported"));
      }
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
      <section className="min-h-0 overflow-y-auto p-5 lg:p-6">
        <header className="mb-5 flex flex-wrap items-end gap-3">
          <div className="mr-auto">
            <h1 className="font-display text-3xl leading-tight">{t("media.createLoop")}</h1>
            <p className="mt-2 max-w-xl text-sm text-muted">{t("media.subtitle")}</p>
          </div>
          <Button variant="ghost" onClick={startCine}>
            <Clapperboard /> {t("cine.new")}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setEditing(null);
              setName("");
              setConfig({ ...DEFAULT_LOOP, seed: Math.floor(Math.random() * 1e6) });
            }}
          >
            <Plus /> {t("media.newLoop")}
          </Button>
        </header>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-3">
            <div className="relative aspect-video overflow-hidden rounded-xl bg-black shadow-xl shadow-black/40 [container-type:size]" data-testid="loop-preview">
              <LoopCanvas config={config} onScale={setPerfScale} />
              {lyrics ? (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center font-semibold text-white [text-shadow:0_0.25cqh_1.2cqh_rgba(0,0,0,.65)]" style={{ fontSize: "8cqh", lineHeight: 1.2 }}>
                  <p>Cuán grande es Él</p>
                  <p>cuán grande es Él</p>
                </div>
              ) : null}
              <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-0.5 text-[11px] font-medium text-white/85">
                {cine ? <Clapperboard className="size-3" /> : null}
                {config.period}s · loop{cine ? ` · ${t("cine.badge")}` : ""}
              </span>
              {cine && perfScale < 1 ? (
                <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] text-white/85" role="status">
                  {t("cine.perf", { pct: Math.round(perfScale * 100) })}
                </span>
              ) : null}
            </div>
            {cine && !webgl ? <p className="text-xs text-muted">{t("cine.noWebgl")}</p> : null}
            {locked ? (
              <div className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/10 p-3 text-sm" role="note" data-testid="cine-locked">
                <CrownBadge tier="premium" className="mt-0.5" />
                <span>
                  {canCine ? t("cine.layersLocked") : t("cine.locked")} <span className="text-muted">{t("plan.upgradeSoon")}</span>
                </span>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-auto flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={lyrics} onChange={(e) => setLyrics(e.target.checked)} className="accent-[var(--accent)]" />
                {t("present.clearText")}
              </label>
              <Select aria-label={t("cine.resolution")} className="h-9 w-auto" value={exportSize} disabled={exporting !== null} onChange={(e) => setExportSize(e.target.value as keyof typeof EXPORT_SIZES)}>
                <option value="1080p">1080p</option>
                <option value="4k" disabled={!can4k}>
                  4K{can4k ? "" : " · Pro"}
                </option>
              </Select>
              <Select aria-label={t("cine.fps")} className="h-9 w-auto" value={exportFps} disabled={exporting !== null} onChange={(e) => setExportFps(Number(e.target.value) as 30 | 60)}>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </Select>
              {exporting !== null ? (
                <Button variant="ghost" onClick={() => abortRef.current?.abort()}>
                  <X /> {t("media.exporting", { pct: exporting })}
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => void exportVideo()} disabled={locked}>
                  <Download /> {t("media.export")}
                </Button>
              )}
              {canOperate ? (
                <Button variant="live" onClick={() => void sendLive()} disabled={locked}>
                  <Radio /> {t("media.sendLive")}
                </Button>
              ) : null}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center gap-1" role="tablist" aria-label={t("cine.gallery")}>
                {[...GALLERY_CATEGORIES, "classic" as const].map((c) => (
                  <button
                    key={c}
                    role="tab"
                    aria-selected={tab === c}
                    onClick={() => setTab(c)}
                    className={cn("press rounded-full px-3 py-1 text-[12px] transition-colors", tab === c ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg")}
                  >
                    {t(`cine.cat.${c}` as MessageKey)}
                  </button>
                ))}
              </div>
              {tab === "classic" ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
                  {PRESETS.map((p) => (
                    <button key={p} onClick={() => setConfig((c) => ({ ...c, preset: p, cine: undefined }))} className="group text-left" aria-pressed={!cine && config.preset === p}>
                      <div className={cn("aspect-video overflow-hidden rounded-md", !cine && config.preset === p ? "outline outline-2 outline-offset-2 outline-accent" : "outline outline-1 outline-white/5 group-hover:outline-muted")}>
                        <LoopCanvas config={{ ...config, preset: p, cine: undefined }} still maxWidth={240} />
                      </div>
                      <span className={cn("mt-1 block text-[12px]", !cine && config.preset === p ? "text-accent" : "text-muted")}>{t(`media.preset.${p}` as MessageKey)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6" data-testid="cine-gallery">
                  {GALLERY.filter((g) => g.category === tab).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        setEditing(null);
                        setName(t(`cine.p.${g.id}` as MessageKey));
                        setActiveLayer(0);
                        setConfig(g.config);
                      }}
                      className="group text-left"
                      data-preset={g.id}
                    >
                      <div className="relative aspect-video overflow-hidden rounded-md outline outline-1 outline-white/5 transition group-hover:outline-muted">
                        <LoopCanvas config={g.config} still maxWidth={280} />
                        {!canCine ? <CrownBadge tier="premium" className="absolute right-1.5 top-1.5" /> : null}
                      </div>
                      <span className="mt-1 block truncate text-[12px] text-muted group-hover:text-fg">{t(`cine.p.${g.id}` as MessageKey)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="loop-name">{t("media.name")}</Label>
              <Input id="loop-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={loopLabel(config)} />
            </div>
            {cine ? (
              <CineEditor config={cine} onChange={setConfig} active={activeLayer} onActive={setActiveLayer} canLayers={canLayers} onBrandColors={brandColors} />
            ) : (
              <>
                <div>
                  <Label>{t("media.palette")}</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PALETTES.map((p) => (
                      <button key={p.name} onClick={() => patch({ colors: p.colors, background: p.background })} className="flex h-8 items-center gap-1.5 rounded-md bg-surface-2 px-1.5 text-[11px] text-muted hover:text-fg">
                        <span className="flex">
                          {p.colors.map((c) => (
                            <span key={c} className="size-3 first:rounded-l-full last:rounded-r-full" style={{ background: c }} />
                          ))}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <Button variant="ghost" className="w-full justify-center" onClick={brandColors}>
                  <Sparkles /> {t("cine.brandColors")}
                </Button>
                <div>
                  <Label>{t("media.colors")}</Label>
                  <div className="flex items-center gap-2">
                    {config.colors.map((c, i) => (
                      <input
                        key={i}
                        type="color"
                        value={c}
                        aria-label={`${t("media.colors")} ${i + 1}`}
                        onChange={(e) => patch({ colors: config.colors.map((x, j) => (j === i ? e.target.value : x)) as LoopConfig["colors"] })}
                        className="h-9 w-12 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
                      />
                    ))}
                    <span className="label-tech ml-2">{t("media.bgColor")}</span>
                    <input type="color" value={config.background} aria-label={t("media.bgColor")} onChange={(e) => patch({ background: e.target.value })} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-transparent p-0.5" />
                  </div>
                </div>
                <Slider label={t("media.period")} value={config.period} min={6} max={40} step={1} onChange={(v) => patch({ period: v })} format={(v) => `${v}s`} />
                <Slider label={t("media.density")} value={config.density} min={0.3} max={2} step={0.1} onChange={(v) => patch({ density: v })} format={(v) => v.toFixed(1)} />
                <Slider label={t("media.softness")} value={config.softness} min={0} max={1} step={0.05} onChange={(v) => patch({ softness: v })} format={(v) => `${Math.round(v * 100)}%`} />
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={config.vignette} onChange={(e) => patch({ vignette: e.target.checked })} className="accent-[var(--accent)]" />
                    {t("media.vignette")}
                  </label>
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => patch({ seed: Math.floor(Math.random() * 1e6) })}>
                    <Shuffle /> {t("media.shuffle")}
                  </Button>
                </div>
              </>
            )}
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" onClick={() => void save(false)} disabled={locked}>
                <Save /> {t("media.save")}
              </Button>
              {editing ? (
                <Button onClick={() => void save(true)} title={t("media.saveAsNew")} aria-label={t("media.saveAsNew")} disabled={locked}>
                  <Plus />
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <aside className="flex min-h-0 flex-col border-border bg-surface lg:border-l">
        <div className="flex h-10 shrink-0 items-center border-b border-border px-3">
          <h2 className="label-tech flex items-center gap-2">
            <Sparkles className="size-3.5" /> {t("media.loops")}
          </h2>
        </div>
        <ul className="max-h-[40%] min-h-0 shrink-0 space-y-1 overflow-y-auto p-2">
          {(loops ?? []).map((l) => (
            <li key={l.id} className={cn("group flex items-center gap-2 rounded-md p-1.5", editing?.id === l.id ? "bg-accent/20" : "hover:bg-surface-2")}>
              <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => load(l)}>
                <span className="block aspect-video w-20 shrink-0 overflow-hidden rounded">
                  <LoopCanvas config={l.config} still maxWidth={160} />
                </span>
                <span className="min-w-0">
                  <span className={cn("block truncate text-sm", editing?.id === l.id && "font-medium")}>{l.name}</span>
                  <span className="block text-[11px] text-muted">{loopLabel(l.config)} · {l.config.period}s</span>
                </span>
              </button>
              <button className="p-1 text-muted opacity-0 hover:text-live group-hover:opacity-100" aria-label={t("common.delete")} onClick={() => void deleteLoop(l.id)}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>

        <div className="flex h-10 shrink-0 items-center justify-between border-y border-border px-3">
          <h2 className="label-tech flex items-center gap-2">
            <Film className="size-3.5" /> {t("media.files")}
          </h2>
          <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
            <Upload /> {t("common.add")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <div
          className={cn("min-h-0 flex-1 overflow-y-auto p-2", dragOver && "bg-accent/5 outline outline-2 -outline-offset-4 outline-accent")}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void upload(e.dataTransfer.files);
          }}
        >
          {(media ?? []).some((m) => m._syncError?.startsWith("PLAN_LIMIT:storage")) ? <UpgradeNotice kind="storage" plan={plan} className="mb-3" /> : null}
          {(media ?? []).length === 0 ? (
            <button onClick={() => fileRef.current?.click()} className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted hover:text-fg">
              <Upload className="size-5" />
              {t("media.upload")}
            </button>
          ) : (
            <ul className="grid grid-cols-2 gap-2">
              {(media ?? []).map((m) => (
                <li key={m.id} className="group">
                  <button
                    className="relative block aspect-video w-full overflow-hidden rounded-md bg-black ring-1 ring-white/5 hover:ring-muted"
                    onClick={() => live.setBackground({ kind: "media", id: m.id, name: m.name, mediaType: m.type })}
                    title={t("media.sendLive")}
                  >
                    <MediaThumb id={m.id} />
                    <span className="absolute left-1 top-1 text-white/80">{m.type === "video" ? <Film className="size-3.5" /> : <ImageIcon className="size-3.5" />}</span>
                    {!current?.is_local && m._needsUpload ? (
                      <span
                        className={cn("absolute right-1 top-1 rounded bg-black/60 p-0.5", m._syncError ? "text-live" : "animate-pulse text-white/80")}
                        title={m._syncError ? t("media.uploadFailed", { error: m._syncError }) : t("media.uploading")}
                      >
                        <CloudUpload className="size-3.5" />
                      </span>
                    ) : null}
                  </button>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{m.name}</span>
                    <button className="text-muted opacity-0 hover:text-live group-hover:opacity-100" aria-label={t("common.delete")} onClick={() => void deleteMedia(m.id)}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
