"use client";

import { motion } from "framer-motion";
import { BookOpen, CloudOff, Monitor, Music } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { useI18n, type MessageKey } from "@/lib/i18n";

const FEATURES: Array<{ icon: React.ReactNode; key: MessageKey }> = [
  { icon: <Music />, key: "landing.f1" },
  { icon: <BookOpen />, key: "landing.f2" },
  { icon: <Monitor />, key: "landing.f3" },
  { icon: <CloudOff />, key: "landing.f4" },
];

export default function Home() {
  const { t } = useI18n();
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_-10%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent)]" />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <svg viewBox="0 0 512 512" className="size-7" aria-hidden>
            <path d="M256 96 400 256 256 416 112 256Z" fill="none" stroke="var(--accent)" strokeWidth="36" strokeLinejoin="round" />
            <circle cx="256" cy="256" r="44" fill="var(--accent)" />
          </svg>
          Mediahub
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">{t("auth.signInGoogle")}</Link>
        </Button>
      </header>

      <main className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }} className="space-y-8">
          <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Mediahub
            <span className="block text-muted">{t("app.tagline")}</span>
          </h1>
          <Button asChild variant="primary" size="lg">
            <Link href="/app">{t("landing.cta")}</Link>
          </Button>
          <ul className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.key} className="flex gap-3 text-sm text-muted [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-accent">
                {f.icon}
                <span>{t(f.key)}</span>
              </li>
            ))}
          </ul>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
          className="overflow-hidden rounded-[var(--radius-panel)] border border-border shadow-2xl"
        >
          <SlideRenderer
            slide={{ id: "demo", kind: "lyrics", lines: ["Cuán grande es Él", "cuán grande es Él"], footer: "Mediahub" }}
          />
        </motion.div>
      </main>
    </div>
  );
}
