"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/misc";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { isEditableTarget } from "@/lib/utils";

const TOUR_KEY = "mediahub-tour-done";

const STEPS: Array<{ target: string; title: MessageKey; body: MessageKey }> = [
  { target: "service", title: "tour.service.title", body: "tour.service.body" },
  { target: "library", title: "tour.library.title", body: "tour.library.body" },
  { target: "slides", title: "tour.slides.title", body: "tour.slides.body" },
  { target: "output", title: "tour.output.title", body: "tour.output.body" },
  { target: "open-output", title: "tour.open.title", body: "tour.open.body" },
];

const SHORTCUTS: Array<[string[], MessageKey]> = [
  [["→", "Espacio"], "help.key.next"],
  [["←"], "help.key.prev"],
  [["B"], "help.key.black"],
  [["L"], "help.key.logo"],
  [["C"], "help.key.clear"],
  [["Esc"], "help.key.clearAll"],
  [["⌘K"], "help.key.palette"],
  [["?"], "help.key.help"],
];

function TourOverlay({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const current = STEPS[step];

  useLayoutEffect(() => {
    const measure = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [current.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      if (e.key === "ArrowRight" || e.key === "Enter") setStep((s) => (s < STEPS.length - 1 ? s + 1 : (onDone(), s)));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onDone]);

  const pad = 6;
  const box = rect ? { left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null;
  // La tarjeta va al costado del objetivo con más espacio libre.
  const cardW = 320;
  const cardStyle: React.CSSProperties = box
    ? box.left + box.width + cardW + 24 < window.innerWidth
      ? { left: box.left + box.width + 16, top: Math.min(Math.max(16, box.top), window.innerHeight - 220) }
      : box.left - cardW - 16 > 0
        ? { left: box.left - cardW - 16, top: Math.min(Math.max(16, box.top), window.innerHeight - 220) }
        : { left: Math.max(16, Math.min(box.left, window.innerWidth - cardW - 16)), top: Math.min(box.top + box.height + 12, window.innerHeight - 220) }
    : { left: "50%", top: "40%", transform: "translateX(-50%)" };

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t(current.title)}>
      {box ? (
        <div
          className="pointer-events-none absolute rounded-xl ring-2 ring-accent transition-all duration-300"
          style={{ ...box, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.62)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/60" />
      )}
      <div className="absolute rounded-xl border border-border bg-surface p-4 shadow-2xl" style={{ ...cardStyle, width: cardW }}>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
          {t("tour.step", { n: step + 1, total: STEPS.length })}
        </p>
        <h2 className="mt-1 text-[15px] font-semibold">{t(current.title)}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{t(current.body)}</p>
        <div className="mt-4 flex items-center gap-2">
          <button className="text-[12px] text-muted hover:text-fg" onClick={onDone}>
            {t("tour.skip")}
          </button>
          <div className="ml-auto flex gap-1.5">
            {step > 0 ? (
              <Button size="sm" variant="ghost" onClick={() => setStep(step - 1)}>
                {t("tour.back")}
              </Button>
            ) : null}
            <Button size="sm" variant="primary" onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : onDone())}>
              {step < STEPS.length - 1 ? t("tour.next") : t("tour.done")}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Ayuda de la cabina: recorrido de bienvenida (la primera vez) y panel de atajos con "?". */
export function OperatorHelp() {
  const { t } = useI18n();
  const [tour, setTour] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Primera visita en este equipo: espera a que la cabina se dibuje.
    if (localStorage.getItem(TOUR_KEY)) return;
    const id = window.setTimeout(() => setTour(true), 700);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const onHelp = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !isEditableTarget(e.target) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("mediahub:help", onHelp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mediahub:help", onHelp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const finish = useCallback(() => {
    localStorage.setItem(TOUR_KEY, "1");
    setTour(false);
  }, []);

  return (
    <>
      {tour ? <TourOverlay onDone={finish} /> : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t("help.title")} description={t("help.subtitle")}>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {SHORTCUTS.map(([keys, label]) => (
              <li key={label} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{t(label)}</span>
                <span className="flex gap-1">
                  {keys.map((k) => (
                    <Kbd key={k}>{k === "Espacio" ? t("help.space") : k}</Kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <ul className="mt-4 space-y-1.5 text-[13px] text-muted">
            <li>· {t("help.tip.drag")}</li>
            <li>· {t("help.tip.sections")}</li>
            <li>· {t("help.tip.rightClick")}</li>
          </ul>
          <div className="mt-5 flex justify-end">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setOpen(false);
                setTour(true);
              }}
            >
              {t("help.tour")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
