"use client";

import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowUp,
  Bold,
  CaseUpper,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Italic,
  Lock,
  Shapes,
  Sticker as StickerIcon,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import type { ReactNode } from "react";
import { GOOGLE_FONTS, type BrandKitData } from "@/lib/brand/kit";
import { align, distribute, duplicate, remove, reorder, type AlignMode } from "@/lib/design/ops";
import type { Design, DesignElement, EnterAnimation } from "@/lib/design/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { EditorImage } from "./design-editor";

const ANIMS: EnterAnimation[] = ["none", "fade", "rise", "drop", "pop", "slide-left", "slide-right", "blur"];
const WEIGHTS = [300, 400, 500, 600, 700, 800, 900];

interface Props {
  design: Design;
  selected: string[];
  onSelect: (ids: string[]) => void;
  onCommit: (next: Design, coalesce?: string) => void;
  brand: BrandKitData;
  images: EditorImage[];
  extra?: ReactNode;
}

/** Panel derecho del editor: propiedades de lo seleccionado, alinear, orden y capas. */
export function DesignInspector({ design, selected, onSelect, onCommit, brand, images, extra }: Props) {
  const { t } = useI18n();
  const sel = design.filter((e) => selected.includes(e.id));
  const one = sel.length === 1 ? sel[0] : null;

  const patch = (p: Partial<DesignElement>, key?: string) => {
    const ids = new Set(selected);
    onCommit(
      design.map((e) => (ids.has(e.id) ? { ...e, ...p } : e)),
      key ? `${selected.join(",")}:${key}` : undefined,
    );
  };
  const alignTo = (mode: AlignMode) => onCommit(align(design, selected, mode));

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto" aria-label={t("design.panel")} data-testid="design-inspector">
      {sel.length ? (
        <section className="space-y-3 rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center gap-1">
            <h3 className="label-tech min-w-0 flex-1 truncate">{one ? layerName(one, t) : t("design.nSelected", { n: sel.length })}</h3>
            <IconBtn
              label={t("design.duplicate")}
              onClick={() => {
                const r = duplicate(design, selected);
                onCommit(r.design);
                onSelect(r.ids);
              }}
            >
              <Copy />
            </IconBtn>
            {one ? (
              <IconBtn label={one.locked ? t("design.unlock") : t("design.lock")} onClick={() => patch({ locked: !one.locked })} pressed={!!one.locked}>
                {one.locked ? <Lock /> : <Unlock />}
              </IconBtn>
            ) : null}
            <IconBtn
              label={t("common.delete")}
              danger
              onClick={() => {
                onCommit(remove(design, selected));
                onSelect([]);
              }}
            >
              <Trash2 />
            </IconBtn>
          </div>

          {/* Alinear */}
          <div>
            <p className="mb-1 text-[11px] text-muted">{sel.length > 1 ? t("design.alignSelection") : t("design.alignPage")}</p>
            <div className="grid grid-cols-6 gap-1" data-testid="design-align">
              <IconBtn label={t("design.align.left")} onClick={() => alignTo("left")}><AlignStartVertical /></IconBtn>
              <IconBtn label={t("design.align.hcenter")} onClick={() => alignTo("hcenter")}><AlignCenterVertical /></IconBtn>
              <IconBtn label={t("design.align.right")} onClick={() => alignTo("right")}><AlignEndVertical /></IconBtn>
              <IconBtn label={t("design.align.top")} onClick={() => alignTo("top")}><AlignStartHorizontal /></IconBtn>
              <IconBtn label={t("design.align.vcenter")} onClick={() => alignTo("vcenter")}><AlignCenterHorizontal /></IconBtn>
              <IconBtn label={t("design.align.bottom")} onClick={() => alignTo("bottom")}><AlignEndHorizontal /></IconBtn>
            </div>
            {sel.length >= 3 ? (
              <div className="mt-1 grid grid-cols-2 gap-1">
                <TextBtn onClick={() => onCommit(distribute(design, selected, "h"))}>
                  <AlignHorizontalSpaceAround /> {t("design.distributeH")}
                </TextBtn>
                <TextBtn onClick={() => onCommit(distribute(design, selected, "v"))}>
                  <AlignVerticalSpaceAround /> {t("design.distributeV")}
                </TextBtn>
              </div>
            ) : null}
          </div>

          {/* Orden */}
          <div>
            <p className="mb-1 text-[11px] text-muted">{t("design.order")}</p>
            <div className="grid grid-cols-4 gap-1">
              <IconBtn label={t("design.toFront")} onClick={() => onCommit(reorder(design, selected, "front"))}><ChevronsUp /></IconBtn>
              <IconBtn label={t("design.forward")} onClick={() => onCommit(reorder(design, selected, "forward"))}><ArrowUp /></IconBtn>
              <IconBtn label={t("design.backward")} onClick={() => onCommit(reorder(design, selected, "backward"))}><ArrowDown /></IconBtn>
              <IconBtn label={t("design.toBack")} onClick={() => onCommit(reorder(design, selected, "back"))}><ChevronsDown /></IconBtn>
            </div>
          </div>

          {one ? (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                <NumField label="X" value={one.x} onChange={(v) => patch({ x: v }, "x")} />
                <NumField label="Y" value={one.y} onChange={(v) => patch({ y: v }, "y")} />
                <NumField label={t("design.w")} value={one.w} min={1} onChange={(v) => patch({ w: v }, "w")} />
                <NumField label={t("design.h")} value={one.h} min={1} onChange={(v) => patch({ h: v }, "h")} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <RangeField label={t("design.rotation")} value={one.rotation} min={-180} max={180} step={1} format={(v) => `${v}°`} onChange={(v) => patch({ rotation: v }, "rot")} />
                <RangeField label={t("design.opacity")} value={one.opacity} min={0.05} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patch({ opacity: v }, "op")} />
              </div>
              {one.type === "text" ? <TextProps el={one} brand={brand} patch={patch} /> : null}
              {one.type === "shape" ? <ShapeProps el={one} brand={brand} patch={patch} /> : null}
              {one.type === "image" ? <ImageProps el={one} images={images} patch={patch} /> : null}
              {one.type === "sticker" && one.stickerText !== undefined ? (
                <Field label={t("design.stickerText")}>
                  <input className="field h-8 w-full" value={one.stickerText} onChange={(e) => patch({ stickerText: e.target.value }, "st")} />
                </Field>
              ) : null}
              <div className="grid grid-cols-[1fr_88px] gap-2">
                <Field label={t("design.animation")}>
                  <select className="field h-8 w-full" value={one.anim ?? "none"} onChange={(e) => patch({ anim: e.target.value as EnterAnimation })} data-testid="design-anim">
                    {ANIMS.map((a) => (
                      <option key={a} value={a}>
                        {t(`design.anim.${a}` as MessageKey)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("design.delay")}>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    className="field h-8 w-full"
                    value={one.delay ?? 0}
                    onChange={(e) => patch({ delay: Math.max(0, Math.min(10, Number(e.target.value) || 0)) }, "delay")}
                  />
                </Field>
              </div>
            </>
          ) : null}
        </section>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-3 text-[12px] text-muted">{t("design.selectHint")}</p>
      )}

      {/* Capas */}
      <section className="rounded-xl border border-border bg-surface p-2" data-testid="design-layers">
        <h3 className="label-tech px-1 pb-1.5">{t("design.layers")}</h3>
        {design.length ? (
          <ul className="space-y-0.5">
            {[...design].reverse().map((el) => (
              <li key={el.id}>
                <div
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[12px]",
                    selected.includes(el.id) ? "bg-accent/20 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
                  )}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    onClick={(e) => onSelect(e.shiftKey ? (selected.includes(el.id) ? selected.filter((x) => x !== el.id) : [...selected, el.id]) : [el.id])}
                    data-layer={el.id}
                  >
                    <span className="[&_svg]:size-3.5">{el.type === "text" ? <Type /> : el.type === "shape" ? <Shapes /> : el.type === "image" ? <ImageIcon /> : <StickerIcon />}</span>
                    <span className={cn("truncate", el.hidden && "line-through opacity-60")}>{layerName(el, t)}</span>
                  </button>
                  <IconBtn small label={el.hidden ? t("design.show") : t("design.hide")} onClick={() => onCommit(design.map((x) => (x.id === el.id ? { ...x, hidden: !x.hidden } : x)))}>
                    {el.hidden ? <EyeOff /> : <Eye />}
                  </IconBtn>
                  <IconBtn small label={el.locked ? t("design.unlock") : t("design.lock")} onClick={() => onCommit(design.map((x) => (x.id === el.id ? { ...x, locked: !x.locked } : x)))}>
                    {el.locked ? <Lock /> : <Unlock />}
                  </IconBtn>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 pb-1 text-[12px] text-muted">{t("design.empty")}</p>
        )}
      </section>

      {extra}
    </aside>
  );
}

function layerName(el: DesignElement, t: (k: MessageKey) => string): string {
  if (el.name) return el.name;
  if (el.type === "text") return el.text?.split("\n")[0].slice(0, 40) || t("design.text");
  if (el.type === "shape") return t(`design.shape.${el.shape ?? "rect"}` as MessageKey);
  if (el.type === "image") return t("design.image");
  return el.stickerText || t(`sticker.${el.sticker}` as MessageKey);
}

function TextProps({ el, brand, patch }: { el: DesignElement; brand: BrandKitData; patch: (p: Partial<DesignElement>, key?: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="space-y-2" data-testid="design-text-props">
      <Field label={t("design.content")}>
        <textarea className="field min-h-16 w-full resize-y py-1.5" value={el.text ?? ""} onChange={(e) => patch({ text: e.target.value }, "text")} data-testid="design-text-content" />
      </Field>
      <div className="grid grid-cols-[1fr_72px] gap-1.5">
        <Field label={t("design.font")}>
          <select className="field h-8 w-full" value={el.font ?? "heading"} onChange={(e) => patch({ font: e.target.value })} data-testid="design-font">
            <option value="heading">{t("design.font.heading")} · {brand.fonts.heading.family}</option>
            <option value="body">{t("design.font.body")} · {brand.fonts.body.family}</option>
            {GOOGLE_FONTS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.family}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("design.size")}>
          <input type="number" min={1} max={60} step={0.5} className="field h-8 w-full" value={el.size ?? 6} onChange={(e) => patch({ size: Math.max(1, Math.min(60, Number(e.target.value) || 6)) }, "size")} data-testid="design-size" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <select className="field h-8 w-20" aria-label={t("design.weight")} value={el.weight ?? 600} onChange={(e) => patch({ weight: Number(e.target.value) })}>
          {WEIGHTS.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
        <IconBtn label={t("design.bold")} pressed={(el.weight ?? 600) >= 700} onClick={() => patch({ weight: (el.weight ?? 600) >= 700 ? 400 : 800 })}><Bold /></IconBtn>
        <IconBtn label={t("design.italic")} pressed={!!el.italic} onClick={() => patch({ italic: !el.italic })}><Italic /></IconBtn>
        <IconBtn label={t("design.uppercase")} pressed={!!el.uppercase} onClick={() => patch({ uppercase: !el.uppercase })}><CaseUpper /></IconBtn>
        <span className="mx-0.5 h-5 w-px bg-border" />
        <IconBtn label={t("design.textLeft")} pressed={el.align === "left"} onClick={() => patch({ align: "left" })}><AlignLeft /></IconBtn>
        <IconBtn label={t("design.textCenter")} pressed={(el.align ?? "center") === "center"} onClick={() => patch({ align: "center" })}><AlignCenter /></IconBtn>
        <IconBtn label={t("design.textRight")} pressed={el.align === "right"} onClick={() => patch({ align: "right" })}><AlignRight /></IconBtn>
      </div>
      <ColorField label={t("design.color")} value={el.color ?? "#ffffff"} brand={brand} onChange={(c) => patch({ color: c }, "color")} />
      <div className="grid grid-cols-2 gap-2">
        <RangeField label={t("design.lineHeight")} value={el.lineHeight ?? 1.15} min={0.8} max={2.2} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => patch({ lineHeight: v }, "lh")} />
        <RangeField label={t("design.spacing")} value={el.letterSpacing ?? 0} min={-0.05} max={0.4} step={0.01} format={(v) => v.toFixed(2)} onChange={(v) => patch({ letterSpacing: v }, "ls")} />
      </div>
      <label className="flex items-center gap-2 text-[12px]">
        <input type="checkbox" checked={!!el.shadow} onChange={(e) => patch({ shadow: e.target.checked })} className="accent-[var(--accent)]" /> {t("design.shadow")}
      </label>
    </div>
  );
}

function ShapeProps({ el, brand, patch }: { el: DesignElement; brand: BrandKitData; patch: (p: Partial<DesignElement>, key?: string) => void }) {
  const { t } = useI18n();
  const rectLike = el.shape === "rect" || el.shape === "ellipse";
  return (
    <div className="space-y-2" data-testid="design-shape-props">
      <ColorField label={t("design.fill")} value={el.fill ?? "#6E4BFF"} brand={brand} onChange={(c) => patch({ fill: c }, "fill")} />
      <label className="flex items-center gap-2 text-[12px]">
        <input type="checkbox" checked={!!el.fill2} onChange={(e) => patch({ fill2: e.target.checked ? brand.palette.secondary || "#FF7A59" : undefined })} className="accent-[var(--accent)]" />
        {t("design.gradient")}
      </label>
      {el.fill2 ? (
        <>
          <ColorField label={t("design.fill2")} value={el.fill2} brand={brand} onChange={(c) => patch({ fill2: c }, "fill2")} />
          <RangeField label={t("design.angle")} value={el.gradientAngle ?? 135} min={0} max={360} step={5} format={(v) => `${v}°`} onChange={(v) => patch({ gradientAngle: v }, "ga")} />
        </>
      ) : null}
      {el.shape === "rect" ? (
        <RangeField label={t("design.radius")} value={el.radius ?? 0} min={0} max={50} step={1} format={(v) => `${v}%`} onChange={(v) => patch({ radius: v }, "radius")} />
      ) : null}
      {rectLike ? (
        <div className="grid grid-cols-[1fr_1fr] gap-2">
          <ColorField label={t("design.stroke")} value={el.stroke ?? "#ffffff"} brand={brand} onChange={(c) => patch({ stroke: c }, "stroke")} compact />
          <RangeField label={t("design.strokeWidth")} value={el.strokeWidth ?? 0} min={0} max={3} step={0.1} format={(v) => v.toFixed(1)} onChange={(v) => patch({ strokeWidth: v, stroke: el.stroke ?? "#ffffff" }, "sw")} />
        </div>
      ) : null}
    </div>
  );
}

function ImageProps({ el, images, patch }: { el: DesignElement; images: EditorImage[]; patch: (p: Partial<DesignElement>, key?: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <Field label={t("design.image")}>
        <select className="field h-8 w-full" value={el.mediaId ?? ""} onChange={(e) => patch({ mediaId: e.target.value })}>
          {images.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-1">
        {(["cover", "contain"] as const).map((f) => (
          <TextBtn key={f} pressed={(el.fit ?? "cover") === f} onClick={() => patch({ fit: f })}>
            {t(`design.fit.${f}` as MessageKey)}
          </TextBtn>
        ))}
      </div>
      <RangeField label={t("design.radius")} value={el.radius ?? 0} min={0} max={50} step={1} format={(v) => `${v}%`} onChange={(v) => patch({ radius: v }, "radius")} />
    </div>
  );
}

// ───────────── Controles chicos ─────────────

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-0.5 block text-[11px] text-muted">{label}</span>
      {children}
    </label>
  );
}

function NumField({ label, value, onChange, min = -100 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <Field label={label}>
      <input
        type="number"
        step={0.5}
        min={min}
        max={200}
        className="field h-8 w-full tabular-nums"
        value={Math.round(value * 10) / 10}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) onChange(Math.max(min, Math.min(200, v)));
        }}
      />
    </Field>
  );
}

function RangeField({ label, value, min, max, step, format, onChange }: { label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="block min-w-0">
      <span className="flex justify-between gap-1 text-[11px] text-muted">
        <span className="truncate">{label}</span>
        <span className="tabular-nums text-fg/80">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[var(--accent)]" />
    </label>
  );
}

export function ColorField({ label, value, brand, onChange, compact }: { label: string; value: string; brand: BrandKitData; onChange: (c: string) => void; compact?: boolean }) {
  const swatches = Array.from(
    new Set([brand.palette.primary, brand.palette.secondary, ...(brand.palette.accents ?? []), brand.palette.text, brand.palette.background, "#ffffff", "#0B0A10", "#6E4BFF", "#A996FF", "#FF7A59", "#F3F1EC"].filter(Boolean)),
  ).slice(0, compact ? 5 : 10);
  return (
    <div>
      <span className="mb-0.5 block text-[11px] text-muted">{label}</span>
      <div className="flex flex-wrap items-center gap-1">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0" aria-label={label} />
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={cn("size-5 rounded-full ring-1 ring-white/15 transition hover:scale-110", value.toLowerCase() === c.toLowerCase() && "ring-2 ring-accent")}
            style={{ background: c }}
            aria-label={c}
            title={c}
          />
        ))}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children, pressed, danger, small }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean; danger?: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(
        "press flex shrink-0 items-center justify-center rounded-md",
        small ? "size-6 [&_svg]:size-3.5" : "h-8 min-w-8 [&_svg]:size-4",
        pressed ? "bg-accent/25 text-fg" : danger ? "text-muted hover:bg-live/15 hover:text-live" : "text-muted hover:bg-surface-2 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function TextBtn({ onClick, children, pressed }: { onClick: () => void; children: ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn("press flex h-8 items-center justify-center gap-1 rounded-md px-2 text-[11px] [&_svg]:size-3.5", pressed ? "bg-accent/25 text-fg" : "bg-surface-2 text-muted hover:text-fg")}
    >
      {children}
    </button>
  );
}
