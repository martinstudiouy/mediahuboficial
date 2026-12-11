"use client";

import { ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * Versión liviana de la cabina para la portada: no usa el motor real de
 * diapositivas (que arrastra la base local y las tipografías) para que la página
 * pública cargue rápido. Se ve igual: fondo aurora quieto y texto centrado.
 */
type MockSlide = { id: string; lines: string[]; label: string; group: "verse" | "chorus" | "bridge" };

const GROUP_BG: Record<MockSlide["group"], string> = {
  verse: "#5a3ee0",
  chorus: "#c8203f",
  bridge: "#8e3bbf",
};

function Slide({ s, big }: { s: MockSlide; big?: boolean }) {
  return (
    <div className="hero-slide flex aspect-video items-center justify-center px-2 text-center">
      <p className={cn("font-semibold leading-tight text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.45)]", big ? "text-[15px]" : "text-[11px]")}>
        {s.lines.map((l) => (
          <span key={l} className="block">{l}</span>
        ))}
      </p>
    </div>
  );
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

const SLIDES: MockSlide[] = [
  { id: "h1", lines: ["Señor mi Dios", "al contemplar los cielos"], label: "Verso 1", group: "verse" },
  { id: "h2", lines: ["el firmamento", "y las estrellas mil"], label: "Verso 1", group: "verse" },
  { id: "h3", lines: ["Mi corazón", "entona la canción"], label: "Coro", group: "chorus" },
  { id: "h4", lines: ["cuán grande es Él", "cuán grande es Él"], label: "Coro", group: "chorus" },
  { id: "h5", lines: ["Santo, santo, santo"], label: "Puente", group: "bridge" },
  { id: "h6", lines: ["digno de adorar"], label: "Puente", group: "bridge" },
];

const SERVICE = [
  { section: "Bienvenida", color: "#30d158" },
  { item: "Anuncios de bienvenida" },
  { section: "Alabanza", color: "#6e4bff" },
  { item: "Cuán grande es Él", live: true },
  { item: "Sublime gracia" },
  { section: "Palabra", color: "#0a84ff" },
  { item: "Juan 3:16-17" },
  { section: "Cierre", color: "#bf5af2" },
  { item: "¡Gracias por venir!" },
];

const STEP_MS = 2600;

/** Vista previa animada de la cabina: avanza sola por la canción como si alguien la operara. */
export function HeroCabin() {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useState(2);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setIdx((i) => (i + 1) % SLIDES.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [reduce]);

    const next = SLIDES[(idx + 1) % SLIDES.length];

  return (
    <div
      className="overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-[0_40px_120px_-30px_rgb(110_75_255/0.45)]"
      role="img"
      aria-label="Vista previa de la cabina de Mediahub: el servicio a la izquierda, las diapositivas de la canción en el centro y la salida en vivo a la derecha."
    >
      <div className="flex h-10 items-center gap-2 border-b border-black/30 px-4" aria-hidden>
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 truncate text-[12px] text-muted">Culto del domingo · 10:00</span>
        <span className="ml-auto flex items-center gap-3 text-[11px] text-muted max-sm:hidden">
          <span className="flex items-center gap-1"><Monitor className="size-3.5" /> Proyector</span>
          <span className="flex items-center gap-1"><Smartphone className="size-3.5" /> Remoto</span>
          <span className="btn-brand rounded-full px-3 py-1 font-medium text-white">Salida abierta</span>
        </span>
      </div>
      <div className="grid grid-cols-[190px_minmax(0,1fr)_260px] max-lg:grid-cols-[minmax(0,1fr)_220px] max-sm:grid-cols-1" aria-hidden>
        <ul className="space-y-0.5 border-r border-black/30 p-2 text-[12px] max-lg:hidden">
          {SERVICE.map((row, i) =>
            "section" in row ? (
              <li
                key={i}
                className="mt-1 rounded-md px-2 py-1 font-semibold uppercase tracking-wide first:mt-0"
                style={{ background: `color-mix(in oklab, ${row.color} 26%, transparent)` }}
              >
                {row.section}
              </li>
            ) : (
              <li key={i} className={cn("flex items-center justify-between rounded-md px-2 py-1", row.live ? "bg-accent text-white" : "text-fg/80")}>
                <span className="truncate">{row.item}</span>
                {row.live ? <span className="rounded bg-select px-1 text-[9px] font-bold text-[#0b0a10]">AIRE</span> : null}
              </li>
            ),
          )}
        </ul>
        <div className="grid grid-cols-3 content-start gap-2.5 bg-bg p-3 max-sm:grid-cols-2">
          {SLIDES.map((s, i) => (
            <div
              key={s.id}
              className={cn(
                "overflow-hidden rounded-md transition-[outline-color,transform] duration-300",
                i === idx ? "scale-[1.02] outline outline-[3px] outline-select" : "outline outline-1 outline-white/5",
              )}
            >
              <Slide s={s} />
              <div className="flex h-5 items-center justify-between px-1.5 text-[10px] font-semibold text-white" style={{ background: GROUP_BG[s.group] }}>
                <span>{s.label}</span>
                <span className="opacity-80">{i + 1}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-2 border-l border-black/30 p-3 max-sm:hidden">
          <p className="label-tech flex items-center gap-1.5">
            <span className="tally-blink size-1.5 rounded-full bg-live" /> En vivo
          </p>
          <div className="relative aspect-video overflow-hidden rounded-md ring-2 ring-select">
            {SLIDES.map((s, i) => (
              <div key={s.id} className={cn("absolute inset-0 transition-opacity duration-500 ease-out", i === idx ? "opacity-100" : "opacity-0")}>
                <Slide s={s} big />
              </div>
            ))}
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-surface-2">
            {reduce ? null : <div key={idx} className="hero-progress h-full rounded-full bg-accent" style={{ animationDuration: `${STEP_MS}ms` }} />}
          </div>
          <p className="truncate text-[11px] text-muted">A continuación: {next.lines.join(" ")}</p>
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            <span className="flex items-center justify-center gap-1 rounded-full bg-surface-2 py-2 text-muted"><ChevronLeft className="size-3.5" /> Anterior</span>
            <span className="flex items-center justify-center gap-1 rounded-full bg-accent py-2 text-white">Siguiente <ChevronRight className="size-3.5" /></span>
          </div>
          <div className="grid grid-cols-4 gap-1 text-[10px] text-muted">
            {["Texto", "Fondo", "Negro", "Logo"].map((l) => (
              <span key={l} className="rounded-md bg-surface-2 py-1.5 text-center">{l}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
