"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { timerRemaining } from "@/lib/live/live-provider";
import type { Slide } from "@/lib/live/types";
import { useLiveReceiver } from "@/lib/live/use-live-receiver";
import { groupColor } from "@/lib/songs/colors";
import { formatDuration } from "@/lib/utils";

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el reloj solo existe en el navegador
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return now;
}

function slideText(slide: Slide | null): string {
  if (!slide) return "";
  return [...slide.lines, slide.subtitle ?? ""].filter(Boolean).join("\n");
}

/**
 * Vista de escenario para músicos y predicador: lo que está al aire, lo que sigue,
 * la hora, el temporizador y los mensajes del operador. Pensada para un monitor de piso.
 */
export default function StagePage() {
  const { t, locale } = useI18n();
  const ws = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("ws") : null;
  const { state, connected } = useLiveReceiver(ws);
  const now = useNow();

  useEffect(() => {
    document.title = `Mediahub · ${t("nav.stage")}`;
  }, [t]);

  const remaining = timerRemaining(state.timer, now ?? 0);
  const current = state.blackout || state.clearText ? null : state.slide;

  return (
    <div className="fixed inset-0 grid grid-rows-[auto_minmax(0,1fr)_auto] bg-black text-white [container-type:size]">
      <header className="flex items-center gap-6 border-b border-white/10 px-[3cqw] py-[1.6cqh]">
        <span className="font-semibold tabular-nums" style={{ fontSize: "6cqh" }}>
          {now ? new Date(now).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--"}
        </span>
        {state.timer ? (
          <span
            className={remaining === 0 ? "font-semibold tabular-nums text-[#ff3b30]" : "font-semibold tabular-nums text-[#30d158]"}
            style={{ fontSize: "6cqh" }}
          >
            {remaining === 0 ? t("stage.end") : formatDuration(remaining)}
          </span>
        ) : null}
        {state.stageShowSection && state.section ? (
          <span className="flex items-center gap-2 truncate font-semibold uppercase tracking-[0.08em] text-white/70" style={{ fontSize: "2.6cqh" }} data-testid="stage-section">
            <span className="inline-block size-[1.4cqh] rounded-full" style={{ background: state.section.color }} />
            {state.section.title}
          </span>
        ) : null}
        <span className="ml-auto truncate text-white/50" style={{ fontSize: "2.6cqh" }}>
          {state.nav ? `${state.nav.title} · ${state.nav.index + 1}/${state.nav.total}` : connected ? "" : t("stage.waiting")}
        </span>
      </header>

      <main className="grid min-h-0 grid-rows-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="flex min-h-0 flex-col justify-center px-[4cqw]">
          <p className="mb-[1cqh] flex items-center gap-3 font-semibold uppercase tracking-[0.08em] text-white/45" style={{ fontSize: "2.2cqh" }}>
            <span className="inline-block size-[1.6cqh]" style={{ background: current ? groupColor(current.group) : "#333" }} />
            {t("stage.current")} {current?.label ? `· ${current.label}` : ""}
          </p>
          <p className="whitespace-pre-line font-semibold leading-[1.15]" style={{ fontSize: "7.5cqh" }}>
            {slideText(current)}
          </p>
        </section>
        <section className="flex min-h-0 flex-col justify-center border-t border-white/10 px-[4cqw]">
          <p className="mb-[1cqh] font-semibold uppercase tracking-[0.08em] text-white/45" style={{ fontSize: "2.2cqh" }}>
            {t("stage.next")} {state.next?.label ? `· ${state.next.label}` : ""}
          </p>
          <p className="line-clamp-3 whitespace-pre-line leading-[1.2] text-[#ffc857]" style={{ fontSize: "5cqh" }}>
            {slideText(state.next)}
          </p>
        </section>
      </main>

      {state.stageMessage ? (
        <footer className="bg-[#ff9f0a] px-[4cqw] py-[1.8cqh] font-semibold text-black" style={{ fontSize: "5cqh" }}>
          {state.stageMessage}
        </footer>
      ) : (
        <footer />
      )}
    </div>
  );
}
