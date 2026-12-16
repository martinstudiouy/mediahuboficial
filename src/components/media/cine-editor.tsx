"use client";

import { CrownBadge } from "@/components/app-shell/plan-crown";
import { ChevronDown, ChevronUp, Eye, EyeOff, Palette, Plus, Shuffle, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  BLEND_MODES,
  CINE_STYLES,
  LAYER_MASKS,
  LOOKS,
  MAX_LAYERS,
  MAX_PERIOD,
  MIN_PERIOD,
  STYLE_PARAMS,
  defaultParams,
  newLayer,
  type CineConfig,
  type CineLayer,
  type CineStyle,
} from "@/lib/loops/cine";
import type { LoopConfig } from "@/lib/loops/presets";
import { cn } from "@/lib/utils";

export function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="block">
      <span className="label-tech flex justify-between gap-2">
        <span className="truncate">{label}</span>
        <span className="text-fg/80 tabular-nums">{format ? format(value) : value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--accent)]" />
    </label>
  );
}

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-border bg-surface/60">
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-sm font-medium">
        {title}
        <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3">{children}</div>
    </details>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number) => (Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(2));

/**
 * Editor de un loop cinematográfico: capas (estilo, colores, controles, fusión,
 * opacidad, máscara), acabado y cámara. Todo cambio se aplica al instante.
 */
export function CineEditor({
  config,
  onChange,
  active,
  onActive,
  canLayers,
  onBrandColors,
}: {
  config: LoopConfig & { cine: CineConfig };
  onChange: (c: LoopConfig) => void;
  active: number;
  onActive: (i: number) => void;
  canLayers: boolean;
  onBrandColors: () => void;
}) {
  const { t } = useI18n();
  const cine = config.cine;
  const layers = cine.layers;
  const idx = Math.min(active, layers.length - 1);
  const layer = layers[idx];

  const setCine = (patch: Partial<CineConfig>) => onChange({ ...config, cine: { ...cine, ...patch } });
  const setLayers = (next: CineLayer[]) => setCine({ layers: next });
  const patchLayer = (patch: Partial<CineLayer>) => setLayers(layers.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const setFinish = (patch: Partial<CineConfig["finish"]>) => setCine({ finish: { ...cine.finish, ...patch } });
  const setCamera = (patch: Partial<CineConfig["camera"]>) => setCine({ camera: { ...cine.camera, ...patch } });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= layers.length) return;
    const next = [...layers];
    const [l] = next.splice(from, 1);
    next.splice(to, 0, l);
    setLayers(next);
    onActive(to);
  };

  return (
    <div className="space-y-3" data-testid="cine-editor">
      <Button variant="ghost" className="w-full justify-center" onClick={onBrandColors}>
        <Palette /> {t("cine.brandColors")}
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <Slider label={t("media.period")} value={config.period} min={MIN_PERIOD} max={MAX_PERIOD} step={1} onChange={(v) => onChange({ ...config, period: v })} format={(v) => `${v}s`} />
        <Slider label={t("cine.speed")} value={cine.speed} min={0.25} max={3} step={0.05} onChange={(v) => setCine({ speed: v })} format={(v) => `${v.toFixed(2)}×`} />
      </div>

      <Section title={t("cine.layers")}>
        <ul className="space-y-1" aria-label={t("cine.layers")}>
          {/* La capa de arriba de la lista es la que se ve encima. */}
          {[...layers.keys()].reverse().map((i) => {
            const l = layers[i];
            return (
              <li key={l.id} className={cn("flex items-center gap-1 rounded-md px-1.5 py-1", i === idx ? "bg-accent/20" : "hover:bg-surface-2")}>
                <button className="p-1 text-muted hover:text-fg" aria-label={t("cine.toggleLayer")} aria-pressed={l.visible} onClick={() => setLayers(layers.map((x, j) => (j === i ? { ...x, visible: !x.visible } : x)))}>
                  {l.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                </button>
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" onClick={() => onActive(i)} aria-current={i === idx}>
                  <span className="flex shrink-0">
                    {l.colors.map((c, k) => (
                      <span key={k} className="size-2.5 first:rounded-l-full last:rounded-r-full" style={{ background: c }} />
                    ))}
                  </span>
                  <span className={cn("truncate", !l.visible && "text-muted line-through")}>{t(`cine.style.${l.style}` as MessageKey)}</span>
                  <span className="ml-auto shrink-0 text-[11px] text-muted">{t(`cine.blend.${l.blend}` as MessageKey)}</span>
                </button>
                <button className="p-1 text-muted hover:text-fg disabled:opacity-30" aria-label={t("cine.moveUp")} disabled={i === layers.length - 1} onClick={() => move(i, i + 1)}>
                  <ChevronUp className="size-3.5" />
                </button>
                <button className="p-1 text-muted hover:text-fg disabled:opacity-30" aria-label={t("cine.moveDown")} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ChevronDown className="size-3.5" />
                </button>
                <button className="p-1 text-muted hover:text-live disabled:opacity-30" aria-label={t("cine.removeLayer")} disabled={layers.length === 1} onClick={() => { setLayers(layers.filter((_, j) => j !== i)); onActive(Math.max(0, i - 1)); }}>
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
        <Button
          size="sm"
          variant="ghost"
          className="w-full justify-center"
          disabled={layers.length >= MAX_LAYERS}
          title={canLayers ? undefined : t("cine.layersLocked")}
          onClick={() => {
            const style: CineStyle = layers.some((l) => l.style === "bokeh") ? "particles" : "bokeh";
            setLayers([...layers, newLayer(style, layer.colors, { blend: "screen", seed: Math.floor(Math.random() * 1e6) })]);
            onActive(layers.length);
          }}
        >
          <Plus /> {t("cine.addLayer")}
          {canLayers ? null : <CrownBadge tier="premium" size="xs" />}
        </Button>

        <div className="space-y-3 border-t border-border pt-3" data-testid="layer-panel">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Label htmlFor="cine-style">{t("cine.styleLabel")}</Label>
              <Select id="cine-style" value={layer.style} onChange={(e) => { const style = e.target.value as CineStyle; patchLayer({ style, params: defaultParams(style) }); }}>
                {CINE_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {t(`cine.style.${s}` as MessageKey)}
                  </option>
                ))}
              </Select>
            </div>
            <Button size="sm" variant="ghost" onClick={() => patchLayer({ seed: Math.floor(Math.random() * 1e6) })}>
              <Shuffle /> {t("cine.variation")}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {layer.colors.map((c, i) => (
              <input
                key={i}
                type="color"
                value={c}
                aria-label={`${t("media.colors")} ${i + 1}`}
                onChange={(e) => patchLayer({ colors: layer.colors.map((x, j) => (j === i ? e.target.value : x)) as CineLayer["colors"] })}
                className="h-8 w-11 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
              />
            ))}
            <span className="label-tech ml-auto">{t("media.bgColor")}</span>
            <input type="color" value={config.background} aria-label={t("media.bgColor")} onChange={(e) => onChange({ ...config, background: e.target.value })} className="h-8 w-11 cursor-pointer rounded-md border border-border bg-transparent p-0.5" />
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            {STYLE_PARAMS[layer.style].map((s) =>
              s.options ? (
                <div key={s.key}>
                  <Label htmlFor={`cine-p-${s.key}`}>{t(`cine.param.${s.key}` as MessageKey)}</Label>
                  <Select id={`cine-p-${s.key}`} value={String(Math.round(layer.params[s.key] ?? s.def))} onChange={(e) => patchLayer({ params: { ...layer.params, [s.key]: Number(e.target.value) } })}>
                    {s.options.map((o, i) => (
                      <option key={o} value={i}>
                        {t(`cine.opt.${o}` as MessageKey)}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <Slider key={s.key} label={t(`cine.param.${s.key}` as MessageKey)} value={layer.params[s.key] ?? s.def} min={s.min} max={s.max} step={s.step} format={num} onChange={(v) => patchLayer({ params: { ...layer.params, [s.key]: v } })} />
              ),
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cine-blend">{t("cine.blendLabel")}</Label>
              <Select id="cine-blend" value={layer.blend} onChange={(e) => patchLayer({ blend: e.target.value as CineLayer["blend"] })}>
                {BLEND_MODES.map((b) => (
                  <option key={b} value={b}>
                    {t(`cine.blend.${b}` as MessageKey)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="cine-mask">{t("cine.maskLabel")}</Label>
              <Select id="cine-mask" value={layer.mask} onChange={(e) => patchLayer({ mask: e.target.value as CineLayer["mask"] })}>
                {LAYER_MASKS.map((m) => (
                  <option key={m} value={m}>
                    {t(`cine.mask.${m}` as MessageKey)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <Slider label={t("cine.opacity")} value={layer.opacity} min={0} max={1} step={0.01} format={pct} onChange={(v) => patchLayer({ opacity: v })} />
        </div>
      </Section>

      <Section title={t("cine.finish")} defaultOpen={false}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3">
          <Slider label={t("cine.grain")} value={cine.finish.grain} min={0} max={1} step={0.01} format={pct} onChange={(v) => setFinish({ grain: v })} />
          <Slider label={t("cine.vignette")} value={cine.finish.vignette} min={0} max={1} step={0.01} format={pct} onChange={(v) => setFinish({ vignette: v })} />
          <Slider label={t("cine.chroma")} value={cine.finish.chroma} min={0} max={1} step={0.01} format={pct} onChange={(v) => setFinish({ chroma: v })} />
          <Slider label={t("cine.blur")} value={cine.finish.blur} min={0} max={1} step={0.01} format={pct} onChange={(v) => setFinish({ blur: v })} />
          <Slider label={t("cine.exposure")} value={cine.finish.exposure} min={-1} max={1} step={0.01} format={num} onChange={(v) => setFinish({ exposure: v })} />
          <Slider label={t("cine.contrast")} value={cine.finish.contrast} min={0.5} max={1.5} step={0.01} format={num} onChange={(v) => setFinish({ contrast: v })} />
          <Slider label={t("cine.saturation")} value={cine.finish.saturation} min={0} max={2} step={0.01} format={num} onChange={(v) => setFinish({ saturation: v })} />
          <Slider label={t("cine.temperature")} value={cine.finish.temperature} min={-1} max={1} step={0.01} format={num} onChange={(v) => setFinish({ temperature: v })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="cine-look">{t("cine.lookLabel")}</Label>
            <Select id="cine-look" value={cine.finish.look} onChange={(e) => setFinish({ look: e.target.value as CineConfig["finish"]["look"] })}>
              {LOOKS.map((l) => (
                <option key={l} value={l}>
                  {t(`cine.look.${l}` as MessageKey)}
                </option>
              ))}
            </Select>
          </div>
          <Slider label={t("cine.lookAmount")} value={cine.finish.lookAmount} min={0} max={1} step={0.01} format={pct} onChange={(v) => setFinish({ lookAmount: v })} />
        </div>
      </Section>

      <Section title={t("cine.camera")} defaultOpen={false}>
        <Slider label={t("cine.pan")} value={cine.camera.pan} min={0} max={1} step={0.01} format={pct} onChange={(v) => setCamera({ pan: v })} />
        <Slider label={t("cine.zoom")} value={cine.camera.zoom} min={0} max={1} step={0.01} format={pct} onChange={(v) => setCamera({ zoom: v })} />
        <Slider label={t("cine.tilt")} value={cine.camera.tilt} min={0} max={1} step={0.01} format={pct} onChange={(v) => setCamera({ tilt: v })} />
      </Section>
    </div>
  );
}
