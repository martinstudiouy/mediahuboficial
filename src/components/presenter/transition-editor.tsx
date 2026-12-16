"use client";

import { CrownBadge } from "@/components/app-shell/plan-crown";
import { RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/lib/i18n";
import {
  EASINGS,
  isBasicKind,
  MAX_DURATION,
  mergeTransition,
  TEXT_ANIMATIONS,
  TRANSITION_KINDS,
  type TransitionKind,
  type TransitionOverride,
  type TransitionSpec,
} from "@/lib/live/transitions";
import { cn } from "@/lib/utils";

/** Mini ícono que sugiere el movimiento de cada transición. */
function KindGlyph({ kind }: { kind: TransitionKind }) {
  const common = "absolute inset-y-1 rounded-[3px]";
  return (
    <span className="relative block h-6 w-10 overflow-hidden rounded-[4px] bg-black/60 ring-1 ring-white/10" aria-hidden>
      {kind === "cut" ? <span className={cn(common, "left-1/2 right-1 bg-accent")} /> : null}
      {kind === "fade" ? <span className={cn(common, "inset-x-1 bg-accent/50")} /> : null}
      {kind === "dissolve" ? <span className={cn(common, "inset-x-1 bg-gradient-to-r from-white/30 to-accent")} /> : null}
      {kind === "through-black" ? <span className={cn(common, "inset-x-1 bg-gradient-to-r from-white/30 via-black to-accent")} /> : null}
      {kind === "slide" ? <span className={cn(common, "left-3 right-[-6px] bg-accent")} /> : null}
      {kind === "push" ? (
        <>
          <span className={cn(common, "-left-2 right-6 bg-white/30")} />
          <span className={cn(common, "left-5 right-[-4px] bg-accent")} />
        </>
      ) : null}
      {kind === "zoom" ? <span className="absolute inset-[5px] rounded-[3px] bg-accent ring-2 ring-accent/40 ring-offset-2 ring-offset-black/60" /> : null}
      {kind === "blur" ? <span className={cn(common, "inset-x-1 bg-accent blur-[3px]")} /> : null}
      {kind === "wipe" ? (
        <>
          <span className={cn(common, "inset-x-1 bg-white/30")} />
          <span className={cn(common, "left-1 right-1/2 bg-accent")} />
        </>
      ) : null}
    </span>
  );
}

/**
 * Editor de transición. En modo "ajuste" (ítem o diapositiva) cada campo puede heredar
 * del nivel de arriba; en modo global edita la transición completa.
 */
export function TransitionEditor({
  value,
  inherited,
  onChange,
  advanced,
  mode,
}: {
  /** Global: la transición completa. Ajuste: solo lo que pisa. */
  value: TransitionOverride;
  /** Lo que valdría sin este ajuste (para mostrarlo y para "volver a heredar"). */
  inherited: TransitionSpec;
  onChange: (next: TransitionOverride) => void;
  advanced: boolean;
  mode: "global" | "override";
}) {
  const { t } = useI18n();
  const shown = mergeTransition(inherited, value);
  const set = (patch: TransitionOverride) => onChange({ ...value, ...patch });
  const overridden = mode === "override" && Object.keys(value).length > 0;

  return (
    <div className="w-[300px] space-y-3 p-3">
      <div>
        <p className="label-tech mb-1.5">{t("tr.kind")}</p>
        <div className="grid grid-cols-3 gap-1.5">
          {TRANSITION_KINDS.map((kind) => {
            const locked = !advanced && !isBasicKind(kind);
            const active = shown.kind === kind;
            return (
              <button
                key={kind}
                type="button"
                disabled={locked}
                onClick={() => set({ kind })}
                aria-pressed={active}
                title={locked ? t("tr.premium") : undefined}
                className={cn(
                  "press relative flex flex-col items-center gap-1 rounded-md px-1 py-1.5 text-[11px]",
                  active ? "bg-accent/20 text-fg ring-1 ring-accent" : "bg-surface-2 text-muted hover:text-fg",
                  locked && "cursor-not-allowed [&>:not(.plan-crown)]:opacity-45",
                )}
              >
                <KindGlyph kind={kind} />
                <span className="truncate">{t(`tr.k.${kind}`)}</span>
                {locked ? <CrownBadge tier="premium" size="xs" className="absolute -right-1 -top-1" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn("grid grid-cols-[1fr_auto] items-center gap-2", shown.kind === "cut" && "opacity-40")}>
        <label className="label-tech" htmlFor="tr-duration">
          {t("tr.duration")}
        </label>
        <span className="text-[12px] tabular-nums text-muted">{shown.duration.toFixed(1).replace(".", ",")} s</span>
        <input
          id="tr-duration"
          type="range"
          min={0}
          max={MAX_DURATION}
          step={0.1}
          value={shown.duration}
          disabled={shown.kind === "cut"}
          onChange={(e) => set({ duration: Number(e.target.value) })}
          className="col-span-2 accent-[var(--accent)]"
        />
      </div>

      <div className="grid grid-cols-[auto_1fr] items-center gap-2">
        <label className="label-tech" htmlFor="tr-easing">
          {t("tr.easing")}
        </label>
        <select
          id="tr-easing"
          value={shown.easing}
          disabled={shown.kind === "cut"}
          onChange={(e) => set({ easing: e.target.value as TransitionSpec["easing"] })}
          className="h-8 rounded-md border border-border bg-surface-2 px-2 text-[12px]"
        >
          {EASINGS.map((e) => (
            <option key={e} value={e}>
              {t(`tr.e.${e}`)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <p className="label-tech mb-1.5 flex items-center gap-1.5">
          {t("tr.text")}
          {!advanced ? <CrownBadge tier="premium" size="xs" /> : null}
        </p>
        <div className="flex flex-wrap gap-1">
          {TEXT_ANIMATIONS.map((a) => (
            <button
              key={a}
              type="button"
              disabled={!advanced && a !== "none"}
              onClick={() => set({ text: a })}
              aria-pressed={shown.text === a}
              className={cn(
                "press h-7 rounded-md px-2 text-[11px]",
                shown.text === a ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg",
                !advanced && a !== "none" && "cursor-not-allowed opacity-45",
              )}
            >
              {t(`tr.t.${a}`)}
            </button>
          ))}
        </div>
        {!advanced ? <p className="mt-1.5 text-[11px] text-muted">{t("tr.premiumHint")}</p> : null}
      </div>

      {mode === "override" ? (
        <button
          type="button"
          disabled={!overridden}
          onClick={() => onChange({})}
          className="press flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-surface-2 text-[12px] text-muted hover:text-fg disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" /> {t("tr.inherit")}
        </button>
      ) : null}
    </div>
  );
}

/** Panel flotante simple anclado a un punto (o a un elemento). Se cierra con Escape o clic afuera. */
export function FloatingPanel({
  x,
  y,
  onClose,
  label,
  children,
}: {
  x: number;
  y: number;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      className="fixed z-50 rounded-xl border border-border bg-surface shadow-2xl shadow-black/50"
      style={{ left: pos.x, top: pos.y }}
    >
      <p className="border-b border-border px-3 py-2 text-[12px] font-semibold">{label}</p>
      {children}
    </div>,
    document.body,
  );
}
