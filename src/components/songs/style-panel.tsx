"use client";

import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Bold, CaseUpper, Italic, RotateCcw, Underline, UnfoldVertical } from "lucide-react";
import type { ReactNode } from "react";
import { Slider } from "@/components/media/cine-editor";
import { FontPicker } from "@/components/songs/font-picker";
import { LyricTemplatePicker } from "@/components/scene/lyric-template-picker";
import { useI18n } from "@/lib/i18n";
import type { LyricStyle } from "@/lib/songs/style";
import { cn } from "@/lib/utils";

function Toggle({ on, inherited, label, onClick, children }: { on: boolean; inherited?: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "press flex size-9 items-center justify-center rounded-lg border text-[13px]",
        on ? (inherited ? "border-accent/40 bg-accent/10 text-fg" : "border-accent bg-accent/25 text-fg") : "border-border text-muted hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function Row({ label, children, onReset, set }: { label: string; children: ReactNode; onReset?: () => void; set?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className={cn("label-tech", set && "text-sand")}>{label}</span>
        {set && onReset ? (
          <button type="button" onClick={onReset} className="text-[11px] text-muted hover:text-fg" aria-label={`${t("style.resetOne")}: ${label}`}>
            {t("style.resetOne")}
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

const omit = (v: LyricStyle, keys: Array<keyof LyricStyle>): LyricStyle => {
  const out = { ...v };
  for (const k of keys) delete out[k];
  return out;
};
const hex = (c: string | undefined, fb: string) => (c && /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) : fb);
const alphaOf = (c: string | undefined) => (c && c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 0.6);
const withAlpha = (c: string, a: number) => `${c.slice(0, 7)}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

/**
 * Controles de estilo de letra para un nivel (canción, sección o diapositiva).
 * `value` = lo que define este nivel; `effective` = el resultado con la herencia.
 */
export function StylePanel({
  value,
  effective,
  onChange,
  palette,
  disabled,
}: {
  value: LyricStyle;
  effective: LyricStyle;
  onChange: (next: LyricStyle) => void;
  palette: string[];
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const set = <K extends keyof LyricStyle>(k: K, v: LyricStyle[K] | undefined) => {
    const next = { ...value, [k]: v };
    if (v === undefined) delete next[k];
    onChange(next);
  };
  const flag = (k: "bold" | "italic" | "underline" | "uppercase") => set(k, !effective[k]);
  const own = (k: keyof LyricStyle) => value[k] !== undefined;

  return (
    <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
      <LyricTemplatePicker current={value} onPick={(st) => onChange(st)} />
      <Row label={t("style.font")} set={own("font")} onReset={() => set("font", undefined)}>
        <FontPicker value={effective.font} onChange={(f) => set("font", f)} label={t("style.font")} />
      </Row>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("style.format")}>
        <Toggle on={!!effective.bold} inherited={!own("bold")} label={t("style.bold")} onClick={() => flag("bold")}>
          <Bold className="size-4" />
        </Toggle>
        <Toggle on={!!effective.italic} inherited={!own("italic")} label={t("style.italic")} onClick={() => flag("italic")}>
          <Italic className="size-4" />
        </Toggle>
        <Toggle on={!!effective.underline} inherited={!own("underline")} label={t("style.underline")} onClick={() => flag("underline")}>
          <Underline className="size-4" />
        </Toggle>
        <Toggle on={!!effective.uppercase} inherited={!own("uppercase")} label={t("style.uppercase")} onClick={() => flag("uppercase")}>
          <CaseUpper className="size-4" />
        </Toggle>
        <span className="mx-1 w-px self-stretch bg-border" />
        {(["left", "center", "right"] as const).map((a) => {
          const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
          return (
            <Toggle key={a} on={(effective.align ?? "center") === a} inherited={!own("align")} label={t(`style.align.${a}`)} onClick={() => set("align", a)}>
              <Icon className="size-4" />
            </Toggle>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Slider label={t("style.size")} value={effective.size ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set("size", v)} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label={t("style.lineHeight")} value={effective.lineHeight ?? 1.15} min={0.8} max={2} step={0.05} onChange={(v) => set("lineHeight", v)} format={(v) => v.toFixed(2)} />
        <Slider label={t("style.letterSpacing")} value={effective.letterSpacing ?? 0} min={-0.05} max={0.4} step={0.01} onChange={(v) => set("letterSpacing", v)} format={(v) => v.toFixed(2)} />
        <Slider label={t("style.shadow")} value={effective.shadow ?? 0} min={0} max={3} step={0.5} onChange={(v) => set("shadow", v)} format={(v) => (v ? v.toFixed(1) : t("style.none"))} />
      </div>

      <Row label={t("style.color")} set={own("color")} onReset={() => set("color", undefined)}>
        <div className="flex flex-wrap items-center gap-1.5">
          <input type="color" aria-label={t("style.color")} value={hex(effective.color, "#ffffff")} onChange={(e) => set("color", e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
          {[...new Set(["#ffffff", "#000000", ...palette])].map((c) => (
            <button key={c} type="button" aria-label={c} onClick={() => set("color", c)} className={cn("size-6 rounded-full border border-white/20", effective.color === c && "ring-2 ring-accent ring-offset-1 ring-offset-surface")} style={{ background: c }} />
          ))}
        </div>
      </Row>

      <Row label={t("style.outline")} set={own("outline") || own("outlineColor")} onReset={() => onChange(omit(value, ["outline", "outlineColor"]))}>
        <div className="flex items-center gap-2">
          <input type="color" aria-label={t("style.outlineColor")} value={hex(effective.outlineColor, "#000000")} onChange={(e) => onChange({ ...value, outlineColor: e.target.value, outline: effective.outline || 0.3 })} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
          <div className="flex-1">
            <Slider label={t("style.outlineWidth")} value={effective.outline ?? 0} min={0} max={1.2} step={0.05} onChange={(v) => set("outline", v)} format={(v) => (v ? v.toFixed(2) : t("style.none"))} />
          </div>
        </div>
      </Row>

      <Row label={t("style.background")} set={own("background")} onReset={() => set("background", undefined)}>
        <div className="flex items-center gap-2">
          <input type="color" aria-label={t("style.backgroundColor")} value={hex(effective.background, "#000000")} onChange={(e) => set("background", withAlpha(e.target.value, alphaOf(effective.background)))} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
          <div className="flex-1">
            <Slider
              label={t("style.backgroundOpacity")}
              value={effective.background ? alphaOf(effective.background) : 0}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => set("background", v > 0 ? withAlpha(hex(effective.background, "#000000"), v) : undefined)}
              format={(v) => (v ? `${Math.round(v * 100)}%` : t("style.none"))}
            />
          </div>
        </div>
      </Row>

      <Row label={t("style.position")} set={own("position") || own("offsetX") || own("offsetY")} onReset={() => onChange(omit(value, ["position", "offsetX", "offsetY"]))}>
        <div className="flex gap-1.5" role="group" aria-label={t("style.position")}>
          {(["top", "center", "bottom"] as const).map((p) => {
            const Icon = p === "top" ? ArrowUpToLine : p === "center" ? UnfoldVertical : ArrowDownToLine;
            return (
              <Toggle key={p} on={(effective.position ?? "center") === p} inherited={!own("position")} label={t(`style.pos.${p}`)} onClick={() => set("position", p)}>
                <Icon className="size-4" />
              </Toggle>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Slider label={t("style.offsetX")} value={effective.offsetX ?? 0} min={-40} max={40} step={1} onChange={(v) => set("offsetX", v || undefined)} format={(v) => `${v}%`} />
          <Slider label={t("style.offsetY")} value={effective.offsetY ?? 0} min={-40} max={40} step={1} onChange={(v) => set("offsetY", v || undefined)} format={(v) => `${v}%`} />
        </div>
      </Row>

      {Object.keys(value).length ? (
        <button type="button" onClick={() => onChange({})} className="press flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-muted hover:bg-surface-2 hover:text-fg">
          <RotateCcw className="size-3.5" /> {t("style.resetLevel")}
        </button>
      ) : null}
    </fieldset>
  );
}
