"use client";

import { motion } from "framer-motion";
import { BookOpen, MonitorPlay, Music, Sparkles, WifiOff } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Button } from "@/components/ui/button";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Background, Slide } from "@/lib/live/types";
import { DEFAULT_LOOP } from "@/lib/loops/presets";
import { groupColor } from "@/lib/songs/colors";

const FEATURES: Array<{ icon: React.ReactNode; key: MessageKey }> = [
  { icon: <Music />, key: "landing.f1" },
  { icon: <BookOpen />, key: "landing.f2" },
  { icon: <MonitorPlay />, key: "landing.f3" },
  { icon: <WifiOff />, key: "landing.f4" },
];

const BG: Background = { kind: "loop", id: "demo", name: "Aurora", loop: { ...DEFAULT_LOOP, colors: ["#0a84ff", "#bf5af2", "#ff375f"], background: "#07060d" } };

const DEMO: Slide[] = [
  { id: "d1", kind: "lyrics", lines: ["Señor mi Dios", "al contemplar los cielos"], label: "Verso 1", group: "verse" },
  { id: "d2", kind: "lyrics", lines: ["el firmamento", "y las estrellas mil"], label: "Verso 1", group: "verse" },
  { id: "d3", kind: "lyrics", lines: ["Mi corazón", "entona la canción"], label: "Coro", group: "chorus" },
  { id: "d4", kind: "lyrics", lines: ["cuán grande es Él", "cuán grande es Él"], label: "Coro", group: "chorus" },
  { id: "d5", kind: "lyrics", lines: ["Santo, santo, santo"], label: "Puente", group: "bridge" },
  { id: "d6", kind: "lyrics", lines: ["digno de adorar"], label: "Puente", group: "bridge" },
];

export default function Home() {
  const { t } = useI18n();
  return (
    <div className="relative min-h-dvh overflow-hidden bg-bg">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-accent/20 blur-[140px]" aria-hidden />
      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <LogoMark />
          <span className="font-display text-xl leading-none">Mediahub</span>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/login">{t("auth.signInGoogle")}</Link>
        </Button>
      </header>

      <main className="relative mx-auto max-w-7xl px-6 pb-24">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }} className="mx-auto max-w-3xl pt-14 text-center">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-[12px] font-medium text-muted">
            <Sparkles className="size-3.5 text-accent" /> Letras · Biblia · Loops · Anuncios
          </p>
          <h1 className="font-display mt-6 text-balance text-5xl leading-[1.02] sm:text-7xl">Proyectá el culto con calma.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">{t("app.tagline")}</p>
          <div className="mt-8 flex justify-center gap-3">
            <Button asChild variant="primary" size="lg" className="rounded-full px-7">
              <Link href="/app">{t("landing.cta")}</Link>
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
          className="mx-auto mt-14 max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl shadow-black/50"
        >
          <div className="flex h-10 items-center gap-2 border-b border-black/30 px-4">
            <span className="size-3 rounded-full bg-[#ff5f57]" />
            <span className="size-3 rounded-full bg-[#febc2e]" />
            <span className="size-3 rounded-full bg-[#28c840]" />
            <span className="ml-3 text-[12px] text-muted">Culto · domingo 10:00</span>
          </div>
          <div className="grid grid-cols-[180px_minmax(0,1fr)_240px] max-md:grid-cols-1">
            <ul className="space-y-0.5 border-r border-black/30 p-2 text-[12px] max-md:hidden">
              <li className="rounded-md px-2 py-1 font-semibold uppercase tracking-wide" style={{ background: "color-mix(in oklab, #30d158 22%, transparent)" }}>Antes del culto</li>
              <li className="px-2 py-1 text-fg/80">Anuncios</li>
              <li className="rounded-md px-2 py-1 font-semibold uppercase tracking-wide" style={{ background: "color-mix(in oklab, #0a84ff 22%, transparent)" }}>Alabanza</li>
              <li className="rounded-md bg-accent px-2 py-1 text-white">Cuán grande es Él</li>
              <li className="px-2 py-1 text-fg/80">Sublime gracia</li>
              <li className="rounded-md px-2 py-1 font-semibold uppercase tracking-wide" style={{ background: "color-mix(in oklab, #bf5af2 22%, transparent)" }}>Mensaje</li>
              <li className="px-2 py-1 text-fg/80">Juan 3:16</li>
            </ul>
            <div className="grid grid-cols-3 gap-2.5 bg-bg p-3">
              {DEMO.map((s, i) => (
                <div key={s.id} className={i === 2 ? "overflow-hidden rounded-md outline outline-[3px] outline-select" : "overflow-hidden rounded-md outline outline-1 outline-white/5"}>
                  <SlideRenderer slide={s} background={BG} stillBackground />
                  <div className="flex h-5 items-center justify-between px-1.5 text-[10px] font-semibold text-white" style={{ background: groupColor(s.group) }}>
                    <span>{s.label}</span>
                    <span className="opacity-80">{i + 1}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 border-l border-black/30 p-3 max-md:hidden">
              <p className="label-tech">En vivo</p>
              <div className="overflow-hidden rounded-md ring-2 ring-select">
                <SlideRenderer slide={DEMO[2]} background={BG} />
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-muted">
                {["Texto", "Fondo", "Negro", "Logo"].map((l) => (
                  <span key={l} className="rounded-md bg-surface-2 py-2 text-center">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        <ul className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.key} className="rounded-xl border border-border bg-surface p-5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-accent/15 text-accent [&_svg]:size-[18px]">{f.icon}</span>
              <p className="mt-3 text-sm text-muted">{t(f.key)}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
