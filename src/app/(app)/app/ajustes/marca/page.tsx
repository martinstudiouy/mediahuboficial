"use client";

import { CrownBadge } from "@/components/app-shell/plan-crown";
import { ArrowLeft, ImagePlus, Palette, Plus, ShieldCheck, Type, Upload, X } from "lucide-react";
import Link from "next/link";
import { MediaImage } from "@/components/media/background-layer";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { TransitionEditor } from "@/components/presenter/transition-editor";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { GOOGLE_FONTS, TEXT_ROLES, type BrandKitData, type FontRef, type TextRole, type TextStyle } from "@/lib/brand/kit";
import { extractPalette, imagePixels, suggestPalette, type Swatch } from "@/lib/brand/palette";
import { BrandFonts, saveBrandKit, useBrandKit } from "@/lib/brand/store";
import { useI18n } from "@/lib/i18n";
import { mergeTransition } from "@/lib/live/transitions";
import type { Slide } from "@/lib/live/types";
import { addFontFile, addMediaFile, useFontFiles, useMediaList } from "@/lib/media/store";
import { hasFeature } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

const SAMPLE: Record<"lyrics" | "scripture" | "announcement", Slide> = {
  lyrics: { id: "brand-lyrics", kind: "lyrics", lines: ["Cuán grande es Él", "mi corazón entona la canción"], footer: "Carl Boberg · Dominio público", label: "Coro" },
  scripture: {
    id: "brand-verse",
    kind: "scripture",
    lines: ["Porque de tal manera amó Dios al mundo, que ha dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna."],
    footer: "Juan 3:16 · RV1909",
  },
  announcement: { id: "brand-ann", kind: "announcement", lines: ["Retiro de jóvenes"], subtitle: "Sábado 18:00 · Inscripciones en recepción", layout: "text" },
};

function Panel({ title, icon, children, right }: { title: string; icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <span className="text-muted [&_svg]:size-4">{icon}</span>
        <h2 className="text-[13px] font-semibold">{title}</h2>
        <div className="ml-auto">{right}</div>
      </header>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function ColorField({ label, value, onChange, onRemove }: { label: string; value: string; onChange: (v: string) => void; onRemove?: () => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]); // eslint-disable-line react-hooks/set-state-in-effect -- refleja cambios externos (p. ej. paleta importada)
  return (
    <div className="flex items-center gap-2">
      <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg ring-1 ring-border" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={label} />
      </label>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted">{label}</p>
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
          }}
          className="w-full bg-transparent font-mono text-[12px] uppercase outline-none"
          aria-label={`${label} (hex)`}
        />
      </div>
      {onRemove ? (
        <button type="button" onClick={onRemove} className="press rounded p-1 text-muted hover:text-fg" aria-label={`Quitar ${label}`}>
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex rounded-lg bg-bg/60 p-0.5 ring-1 ring-border" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("press h-7 flex-1 rounded-md px-2 text-[11px]", value === o.value ? "bg-accent text-white" : "text-muted hover:text-fg")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[12px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--accent)]" />
      {label}
    </label>
  );
}

export default function BrandPage() {
  const { t } = useI18n();
  const toast = useToast();
  const { current, plan, canEdit } = useWorkspace();
  const wsId = current!.id;
  const saved = useBrandKit(wsId);
  const [draft, setDraft] = useState<BrandKitData | null>(null);
  const kit = draft ?? saved;
  const [role, setRole] = useState<TextRole>("lyrics");
  const [swatches, setSwatches] = useState<Swatch[] | null>(null);
  const images = (useMediaList(wsId) ?? []).filter((m) => m.type === "image");
  const fontFiles = useFontFiles(wsId) ?? [];
  const canImportPalette = hasFeature(plan, "brand_kit_canva");
  const advanced = hasFeature(plan, "transitions_advanced");
  const fontRef = useRef<HTMLInputElement>(null);
  const paletteRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const [logoSlot, setLogoSlot] = useState<keyof BrandKitData["logos"]>("light");

  // Guarda solo, medio segundo después del último cambio.
  useEffect(() => {
    if (!draft) return;
    const id = setTimeout(() => {
      void saveBrandKit(wsId, draft).then(() => setDraft(null));
    }, 500);
    return () => clearTimeout(id);
  }, [draft, wsId]);

  const update = (fn: (k: BrandKitData) => BrandKitData) => {
    if (!canEdit) return;
    setDraft(fn(kit));
  };
  const setStyle = (patch: Partial<TextStyle>) => update((k) => ({ ...k, styles: { ...k.styles, [role]: { ...k.styles[role], ...patch } } }));
  const setFont = (which: "heading" | "body", value: string) => {
    const [source, id] = value.split(":") as [FontRef["source"], string];
    const f: FontRef = source === "file" ? { family: fontFiles.find((x) => x.id === id)?.name ?? "Fuente", source, media_id: id } : { family: id, source };
    update((k) => ({ ...k, fonts: { ...k.fonts, [which]: f } }));
  };
  const fontValue = (f: FontRef) => (f.source === "file" ? `file:${f.media_id}` : `${f.source}:${f.family}`);
  const st = kit.styles[role];
  const colorOptions = [
    { value: "text", label: t("brand.c.text") },
    { value: "primary", label: t("brand.c.primary") },
    { value: "secondary", label: t("brand.c.secondary") },
    ...kit.palette.accents.map((_, i) => ({ value: `accent:${i}`, label: `${t("brand.c.accent")} ${i + 1}` })),
  ];

  const onPaletteFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setSwatches(extractPalette(await imagePixels(file)));
    } catch {
      toast(t("brand.paletteError"), "error");
    }
  };

  const onFontFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const rec = await addFontFile(wsId, file);
      update((k) => ({ ...k, fonts: { ...k.fonts, heading: { family: rec.name, source: "file", media_id: rec.id } } }));
      toast(t("brand.fontAdded"));
    } catch (e) {
      toast((e as Error).message === "TOO_BIG" ? t("brand.fontTooBig") : t("brand.fontUnsupported"), "error");
    }
  };

  const onLogoFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const rec = await addMediaFile(wsId, file);
      update((k) => ({ ...k, logos: { ...k.logos, [logoSlot]: rec.id } }));
    } catch {
      toast(t("media.unsupported"), "error");
    }
  };

  const suggestion = swatches ? suggestPalette(swatches) : null;

  return (
    <div className="h-full overflow-y-auto">
      <BrandFonts brand={kit} />
      <div className="mx-auto grid max-w-[1400px] gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Link href="/app/ajustes" className="press rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t("settings.title")}>
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <h1 className="font-display text-2xl leading-tight">{t("brand.title")}</h1>
              <p className="text-[13px] text-muted">{t("brand.subtitle")}</p>
            </div>
            <span className="ml-auto text-[11px] text-muted" aria-live="polite">
              {draft ? t("brand.saving") : t("brand.saved")}
            </span>
          </div>
          {!canEdit ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">{t("brand.readOnly")}</p> : null}

          {/* Paleta */}
          <Panel
            title={t("brand.palette")}
            icon={<Palette />}
            right={
              <Button
                size="sm"
                variant="ghost"
                disabled={!canEdit || !canImportPalette}
                title={!canImportPalette ? t("tr.premium") : undefined}
                onClick={() => paletteRef.current?.click()}
              >
                <ImagePlus /> {t("brand.fromImage")}
                {canImportPalette ? null : <CrownBadge tier="premium" size="xs" />}
              </Button>
            }
          >
            <input ref={paletteRef} type="file" accept="image/*" hidden onChange={(e) => void onPaletteFile(e.target.files?.[0])} aria-label={t("brand.fromImage")} />
            {swatches && suggestion ? (
              <div className="rounded-lg border border-accent/40 bg-accent/5 p-3" data-testid="palette-suggestion">
                <p className="mb-2 text-[12px]">{t("brand.foundColors")}</p>
                <div className="mb-3 flex h-8 overflow-hidden rounded-md ring-1 ring-border">
                  {swatches.map((s) => (
                    <span key={s.hex} title={s.hex} style={{ background: s.hex, flexGrow: Math.max(s.share, 0.04) }} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      update((k) => ({ ...k, palette: suggestion }));
                      setSwatches(null);
                      toast(t("brand.paletteApplied"));
                    }}
                  >
                    {t("brand.usePalette")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSwatches(null)}>
                    {t("common.cancel")}
                  </Button>
                </div>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField label={t("brand.c.primary")} value={kit.palette.primary} onChange={(v) => update((k) => ({ ...k, palette: { ...k.palette, primary: v } }))} />
              <ColorField label={t("brand.c.secondary")} value={kit.palette.secondary} onChange={(v) => update((k) => ({ ...k, palette: { ...k.palette, secondary: v } }))} />
              <ColorField label={t("brand.c.background")} value={kit.palette.background} onChange={(v) => update((k) => ({ ...k, palette: { ...k.palette, background: v } }))} />
              <ColorField label={t("brand.c.text")} value={kit.palette.text} onChange={(v) => update((k) => ({ ...k, palette: { ...k.palette, text: v } }))} />
              {kit.palette.accents.map((c, i) => (
                <ColorField
                  key={i}
                  label={`${t("brand.c.accent")} ${i + 1}`}
                  value={c}
                  onChange={(v) => update((k) => ({ ...k, palette: { ...k.palette, accents: k.palette.accents.map((x, j) => (j === i ? v : x)) } }))}
                  onRemove={() => update((k) => ({ ...k, palette: { ...k.palette, accents: k.palette.accents.filter((_, j) => j !== i) } }))}
                />
              ))}
            </div>
            {kit.palette.accents.length < 6 ? (
              <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => update((k) => ({ ...k, palette: { ...k.palette, accents: [...k.palette.accents, "#64d2ff"] } }))}>
                <Plus /> {t("brand.addAccent")}
              </Button>
            ) : null}
          </Panel>

          {/* Tipografías */}
          <Panel
            title={t("brand.fonts")}
            icon={<Type />}
            right={
              <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => fontRef.current?.click()}>
                <Upload /> {t("brand.uploadFont")}
              </Button>
            }
          >
            <input ref={fontRef} type="file" accept=".woff2,.woff,.ttf,.otf" hidden onChange={(e) => void onFontFile(e.target.files?.[0])} aria-label={t("brand.uploadFont")} />
            <div className="grid gap-3 sm:grid-cols-2">
              {(["heading", "body"] as const).map((which) => (
                <div key={which}>
                  <label className="mb-1 block text-[11px] text-muted" htmlFor={`font-${which}`}>
                    {t(which === "heading" ? "brand.fontHeading" : "brand.fontBody")}
                  </label>
                  <select
                    id={`font-${which}`}
                    value={fontValue(kit.fonts[which])}
                    disabled={!canEdit}
                    onChange={(e) => setFont(which, e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-[13px]"
                  >
                    {fontFiles.length ? (
                      <optgroup label={t("brand.yourFonts")}>
                        {fontFiles.map((f) => (
                          <option key={f.id} value={`file:${f.id}`}>
                            {f.name}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {(["sans", "serif", "display"] as const).map((kind) => (
                      <optgroup key={kind} label={t(`brand.kind.${kind}`)}>
                        {GOOGLE_FONTS.filter((g) => g.kind === kind).map((g) => (
                          <option key={g.family} value={`google:${g.family}`}>
                            {g.family}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="mt-2 truncate text-2xl" style={{ fontFamily: `"${kit.fonts[which].source === "file" ? `mh-${kit.fonts[which].media_id}` : kit.fonts[which].family}"` }}>
                    {which === "heading" ? "Aa Bb Cc · 123" : "Santo, santo, santo"}
                  </p>
                </div>
              ))}
            </div>
          </Panel>

          {/* Logos */}
          <Panel title={t("brand.logos")} icon={<ImagePlus />}>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => void onLogoFile(e.target.files?.[0])} aria-label={t("brand.uploadLogo")} />
            <div className="grid gap-3 sm:grid-cols-3">
              {(["light", "dark", "watermark"] as const).map((slot) => (
                <div key={slot} className="space-y-1.5">
                  <p className="text-[11px] text-muted">{t(`brand.logo.${slot}`)}</p>
                  <div className={cn("flex h-20 items-center justify-center overflow-hidden rounded-lg ring-1 ring-border", slot === "dark" ? "bg-white" : "bg-black")}>
                    <LogoPreview id={kit.logos[slot] ?? null} />
                  </div>
                  <select
                    value={kit.logos[slot] ?? ""}
                    disabled={!canEdit}
                    onChange={(e) => update((k) => ({ ...k, logos: { ...k.logos, [slot]: e.target.value || null } }))}
                    className="h-8 w-full rounded-md border border-border bg-surface-2 px-2 text-[12px]"
                    aria-label={t(`brand.logo.${slot}`)}
                  >
                    <option value="">{t("brand.none")}</option>
                    {images.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      setLogoSlot(slot);
                      logoRef.current?.click();
                    }}
                    className="press text-[11px] text-accent hover:underline disabled:opacity-40"
                  >
                    {t("brand.uploadLogo")}
                  </button>
                </div>
              ))}
            </div>
          </Panel>

          {/* Estilos de texto */}
          <Panel title={t("brand.styles")} icon={<Type />}>
            <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("brand.styles")}>
              {TEXT_ROLES.map((r) => (
                <button
                  key={r}
                  role="tab"
                  aria-selected={role === r}
                  onClick={() => setRole(r)}
                  className={cn("press h-8 rounded-md px-3 text-[12px]", role === r ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg")}
                >
                  {t(`brand.role.${r}`)}
                </button>
              ))}
            </div>
            <fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[11px] text-muted">{t("brand.s.font")}</p>
                <Segmented
                  label={t("brand.s.font")}
                  value={st.font}
                  onChange={(font) => setStyle({ font })}
                  options={[
                    { value: "heading", label: t("brand.fontHeading") },
                    { value: "body", label: t("brand.fontBody") },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted" htmlFor="st-weight">
                  {t("brand.s.weight")}
                </label>
                <select
                  id="st-weight"
                  value={st.weight}
                  onChange={(e) => setStyle({ weight: Number(e.target.value) as TextStyle["weight"] })}
                  className="h-8 w-full rounded-md border border-border bg-surface-2 px-2 text-[12px]"
                >
                  {([400, 500, 600, 700, 800, 900] as const).map((w) => (
                    <option key={w} value={w}>
                      {t(`brand.w.${w}`)}
                    </option>
                  ))}
                </select>
              </div>
              <Range label={t("brand.s.size")} value={st.scale} min={0.6} max={1.6} step={0.05} format={(v) => `${Math.round(v * 100)} %`} onChange={(scale) => setStyle({ scale })} />
              <Range label={t("brand.s.lineHeight")} value={st.lineHeight} min={0.8} max={2} step={0.05} format={(v) => v.toFixed(2).replace(".", ",")} onChange={(lineHeight) => setStyle({ lineHeight })} />
              <div>
                <p className="mb-1 text-[11px] text-muted">{t("brand.s.position")}</p>
                <Segmented
                  label={t("brand.s.position")}
                  value={st.position}
                  onChange={(position) => setStyle({ position })}
                  options={[
                    { value: "top", label: t("brand.pos.top") },
                    { value: "center", label: t("brand.pos.center") },
                    { value: "bottom", label: t("brand.pos.bottom") },
                  ]}
                />
              </div>
              <div>
                <p className="mb-1 text-[11px] text-muted">{t("brand.s.align")}</p>
                <Segmented
                  label={t("brand.s.align")}
                  value={st.align}
                  onChange={(align) => setStyle({ align })}
                  options={[
                    { value: "left", label: t("brand.align.left") },
                    { value: "center", label: t("brand.align.center") },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted" htmlFor="st-color">
                  {t("brand.s.color")}
                </label>
                <select
                  id="st-color"
                  value={colorOptions.some((o) => o.value === st.color) ? st.color : "text"}
                  onChange={(e) => setStyle({ color: e.target.value })}
                  className="h-8 w-full rounded-md border border-border bg-surface-2 px-2 text-[12px]"
                >
                  {colorOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <Range label={t("brand.s.margin")} value={st.margin} min={0} max={20} step={1} format={(v) => `${v} %`} onChange={(margin) => setStyle({ margin })} />
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                <Toggle label={t("brand.s.uppercase")} checked={st.uppercase} onChange={(uppercase) => setStyle({ uppercase })} />
                <Toggle label={t("brand.s.shadow")} checked={st.shadow} onChange={(shadow) => setStyle({ shadow })} />
                <Toggle label={t("brand.s.outline")} checked={st.outline} onChange={(outline) => setStyle({ outline })} />
              </div>
            </fieldset>
          </Panel>

          {/* Transición por defecto */}
          <Panel title={t("brand.transition")} icon={<Palette />}>
            <p className="text-[12px] text-muted">{t("brand.transitionHint")}</p>
            <div className="-m-3">
              <TransitionEditor
                mode="global"
                value={kit.transition}
                inherited={kit.transition}
                advanced={advanced}
                onChange={(o) => update((k) => ({ ...k, transition: mergeTransition(k.transition, o) }))}
              />
            </div>
          </Panel>

          {/* Licencia CCLI de la iglesia */}
          <Panel title={t("ccli.title")} icon={<ShieldCheck />}>
            <p className="text-[12px] text-muted">{t("ccli.hint")}</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <span className="label-tech">{t("ccli.license")}</span>
                <input
                  value={kit.church.ccliLicense}
                  inputMode="numeric"
                  placeholder="1234567"
                  aria-label={t("ccli.license")}
                  disabled={!canEdit}
                  onChange={(e) => update((k) => ({ ...k, church: { ...k.church, ccliLicense: e.target.value.replace(/\D/g, "").slice(0, 12) } }))}
                  className="h-9 w-40 rounded-lg border border-border bg-bg px-3 tabular-nums focus:border-accent focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={kit.church.showLicense}
                  disabled={!canEdit}
                  onChange={(e) => update((k) => ({ ...k, church: { ...k.church, showLicense: e.target.checked } }))}
                  className="accent-[var(--accent)]"
                />
                {t("ccli.show")}
              </label>
            </div>
          </Panel>
        </div>

        {/* Vista previa en vivo */}
        <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start" aria-label={t("brand.preview")}>
          <p className="label-tech">{t("brand.preview")}</p>
          {(["lyrics", "scripture", "announcement"] as const).map((k) => (
            <div key={k} className="overflow-hidden rounded-xl shadow-lg shadow-black/30 ring-1 ring-border" data-testid={`brand-preview-${k}`}>
              <SlideRenderer slide={SAMPLE[k]} brand={kit} stillBackground />
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[11px] text-muted">
        {label} <span className="tabular-nums">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
    </label>
  );
}

function LogoPreview({ id }: { id: string | null }) {
  // Reutiliza el mismo componente que la salida.
  return id ? <LogoImg id={id} /> : <span className="text-[11px] text-white/40">—</span>;
}

function LogoImg({ id }: { id: string }) {
  return <MediaImage id={id} className="max-h-16 max-w-[85%] object-contain" />;
}
