"use client";

import { useEffect, useState } from "react";
import { fontStack, type BrandKitData } from "@/lib/brand/kit";
import type { CountdownState } from "@/lib/live/types";
import { countdownRemaining, countdownTemplate, formatClock } from "@/lib/scene/countdown";
import { cn } from "@/lib/utils";

function useTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Cuenta regresiva proyectada según su plantilla. Va encima del fondo, dentro del lienzo 16:9. */
export function CountdownView({ countdown, brand, still = false }: { countdown: CountdownState; brand: BrandKitData; still?: boolean }) {
  const now = useTick(!still && countdown.endsAt !== null);
  const tpl = countdownTemplate(countdown.template);
  const left = countdownRemaining(countdown, now);
  const done = left === 0;
  const progress = countdown.durationSec > 0 ? 1 - left / countdown.durationSec : 1;
  const clock = formatClock(left);
  const heading = fontStack(brand.fonts.heading);
  const body = fontStack(brand.fonts.body);
  const accent = brand.palette.primary;
  const text = brand.palette.text;

  if (tpl.mode === "corner") {
    return (
      <div className={cn("absolute z-10", tpl.look === "pill" ? "right-[3cqw] top-[4cqh]" : "bottom-[4cqh] right-[3cqw]")} data-countdown={tpl.id}>
        <div
          className={cn("flex items-center gap-[1.4cqh] text-white", tpl.look === "pill" ? "rounded-full px-[2.6cqh] py-[1.2cqh]" : "rounded-[2cqh] px-[2.4cqh] py-[1.6cqh]")}
          style={{
            background: tpl.look === "pill" ? `linear-gradient(135deg, ${accent}, ${brand.palette.secondary})` : "rgba(11,10,16,.55)",
            backdropFilter: tpl.look === "glass" ? "blur(1.5cqh)" : undefined,
            border: tpl.look === "glass" ? "0.15cqh solid rgba(255,255,255,.18)" : undefined,
            boxShadow: "0 1cqh 3cqh rgba(0,0,0,.35)",
          }}
        >
          {countdown.title ? <span style={{ fontFamily: body, fontSize: "2.4cqh" }} className="opacity-85">{countdown.title}</span> : null}
          <span className="tabular-nums" style={{ fontFamily: heading, fontSize: "4.6cqh", fontWeight: 800 }}>
            {done && countdown.doneText ? countdown.doneText : clock}
          </span>
        </div>
      </div>
    );
  }

  const digits = (
    <span className="tabular-nums leading-none" style={{ fontFamily: heading, fontWeight: tpl.look === "minimal" ? 200 : 800, fontSize: tpl.look === "ring" ? "17cqh" : "26cqh", color: text, textShadow: "0 0.6cqh 3cqh rgba(0,0,0,.45)" }}>
      {clock}
    </span>
  );

  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[3cqh]" style={{ background: tpl.background }} data-countdown={tpl.id}>
      {countdown.title ? (
        <p
          className={cn("text-center", tpl.look !== "minimal" && "uppercase")}
          style={{ fontFamily: body, fontSize: tpl.look === "minimal" ? "4.4cqh" : "3.6cqh", letterSpacing: tpl.look === "minimal" ? "0.02em" : "0.28em", color: text, opacity: 0.85 }}
        >
          {countdown.title}
        </p>
      ) : null}

      {done && countdown.doneText ? (
        <p className="countdown-done text-center" style={{ fontFamily: heading, fontWeight: 800, fontSize: "14cqh", color: text }}>
          {countdown.doneText}
        </p>
      ) : tpl.look === "ring" ? (
        <div className="relative flex items-center justify-center" style={{ width: "52cqh", height: "52cqh" }}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
            <circle cx="50" cy="50" r="46" fill="none" stroke={accent} strokeWidth="3.4" strokeLinecap="round" strokeDasharray={`${(1 - progress) * 289} 289`} style={{ transition: "stroke-dasharray .3s linear" }} />
          </svg>
          {digits}
        </div>
      ) : tpl.look === "digits" ? (
        <div className="flex items-center gap-[1.6cqh]">
          {clock.split("").map((ch, i) =>
            ch === ":" ? (
              <span key={i} style={{ fontFamily: heading, fontSize: "16cqh", color: text, opacity: 0.6 }}>:</span>
            ) : (
              <span key={i} className="flex items-center justify-center rounded-[2cqh] tabular-nums" style={{ width: "15cqh", height: "22cqh", background: "linear-gradient(180deg,#1E1C2A 0 49.6%,#15141E 50.4% 100%)", boxShadow: "0 1cqh 3cqh rgba(0,0,0,.5), inset 0 0 0 0.15cqh rgba(255,255,255,.06)", fontFamily: heading, fontWeight: 800, fontSize: "17cqh", color: text }}>
                {ch}
              </span>
            ),
          )}
        </div>
      ) : tpl.look === "pill" ? (
        <div className="rounded-full px-[6cqh] py-[2cqh]" style={{ background: "rgba(0,0,0,.28)", boxShadow: `inset 0 0 0 0.4cqh ${accent}, 0 0 6cqh ${accent}55` }}>
          {digits}
        </div>
      ) : (
        digits
      )}

      {tpl.look === "bar" && !done ? (
        <div className="absolute bottom-[8cqh] left-[12cqw] right-[12cqw] h-[1.2cqh] overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full" style={{ width: `${progress * 100}%`, background: `linear-gradient(90deg, ${accent}, ${brand.palette.secondary})`, transition: "width .3s linear" }} />
        </div>
      ) : null}
    </div>
  );
}
