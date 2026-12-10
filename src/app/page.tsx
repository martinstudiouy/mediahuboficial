"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { Clock } from "@/components/app-shell/clock";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Button } from "@/components/ui/button";
import { useI18n, type MessageKey } from "@/lib/i18n";

const FEATURES: Array<{ code: string; key: MessageKey }> = [
  { code: "LTR", key: "landing.f1" },
  { code: "BBL", key: "landing.f2" },
  { code: "PGM", key: "landing.f3" },
  { code: "OFF", key: "landing.f4" },
];

export default function Home() {
  const { t } = useI18n();
  return (
    <div className="bg-grid relative min-h-dvh overflow-hidden">
      <header className="relative mx-auto flex max-w-7xl items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <LogoMark />
          <span className="font-display text-xl leading-none tracking-wide">Mediahub</span>
        </div>
        <div className="flex items-center gap-3">
          <Clock />
          <Button asChild variant="secondary" size="sm">
            <Link href="/login">{t("auth.signInGoogle")}</Link>
          </Button>
        </div>
      </header>

      <main className="relative mx-auto grid max-w-7xl gap-10 px-6 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:items-end">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }} className="space-y-8">
          <p className="label-tech flex items-center gap-2">
            <span className="tally-blink size-2 bg-live" /> En el aire · domingo 10:00
          </p>
          <h1 className="font-display text-balance text-6xl leading-[0.88] sm:text-8xl">
            La cabina
            <br />
            de tu iglesia<span className="text-accent">.</span>
          </h1>
          <p className="max-w-md text-lg text-muted">{t("app.tagline")}</p>
          <div className="flex gap-3">
            <Button asChild variant="primary" size="lg">
              <Link href="/app">{t("landing.cta")} →</Link>
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="border border-border bg-surface"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="label-tech flex items-center gap-2">
              <span className="size-2 bg-live" /> PGM · Programa
            </span>
            <span className="font-mono text-[11px] text-muted tabular-nums">1920×1080 · 60</span>
          </div>
          <SlideRenderer slide={{ id: "demo", kind: "lyrics", lines: ["Cuán grande es Él", "cuán grande es Él"], footer: "Verso 1 · CCLI 14181" }} />
          <div className="grid grid-cols-3 border-t border-border font-mono text-[11px] uppercase tracking-widest text-muted">
            <span className="border-r border-border px-3 py-2">B · Negro</span>
            <span className="border-r border-border px-3 py-2">L · Logo</span>
            <span className="px-3 py-2">C · Limpiar</span>
          </div>
        </motion.div>

        <ul className="grid gap-px border border-border bg-border sm:grid-cols-2 lg:col-span-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.key} className="space-y-2 bg-surface p-5">
              <span className="font-mono text-[11px] tracking-widest text-accent">{f.code}</span>
              <p className="text-sm text-muted">{t(f.key)}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
