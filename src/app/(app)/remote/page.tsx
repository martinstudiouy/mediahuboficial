"use client";

import { ChevronLeft, ChevronRight, Eraser, Image as ImageIcon, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { BrandFonts } from "@/lib/brand/store";
import { useI18n } from "@/lib/i18n";
import { useLiveReceiver } from "@/lib/live/use-live-receiver";
import { isCloudConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Control remoto para el celular: anterior/siguiente grandes y los botones de limpiar.
 * En el mismo equipo usa BroadcastChannel; entre dispositivos, Supabase Realtime.
 */
export default function RemotePage() {
  const { t } = useI18n();
  const [ws, setWs] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el parámetro solo se lee en el navegador
    setWs(new URLSearchParams(window.location.search).get("ws"));
    document.title = `Mediahub · ${t("remote.title")}`;
  }, [t]);
  const { state, send, connected } = useLiveReceiver(ws);

  const vibrate = () => navigator.vibrate?.(12);
  const act = (fn: () => void) => () => {
    vibrate();
    fn();
  };

  return (
    <div className="dark flex min-h-dvh flex-col bg-bg text-fg">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <LogoMark />
        <span className="font-display text-lg leading-none">{t("remote.title")}</span>
        <span className={cn("ml-auto flex items-center gap-1.5 text-[12px] font-medium", connected ? "text-ok" : "text-muted")}>
          <span className={cn("size-2 rounded-full", connected ? "bg-ok" : "bg-muted/50")} />
          {connected ? t("remote.connected") : "…"}
        </span>
      </header>

      <div className="space-y-2 p-4">
        <div className="overflow-hidden rounded-xl ring-2 ring-select">
          <BrandFonts brand={state.brand} />
        <SlideRenderer
            slide={state.slide}
            brand={state.brand}
            background={state.background}
            blackout={state.blackout}
            logo={state.logo}
            clearText={state.clearText}
            stillBackground
            animate
            transition={state.transition}
            transitionsAdvanced={state.transitionsAdvanced}
            countdown={state.countdown}
            stickers={state.stickers}
          lowerThird={state.lowerThird}
          />
        </div>
        <p className="truncate text-sm text-muted">
          {state.nav ? `${state.nav.title} · ${state.nav.index + 1}/${state.nav.total}` : t("remote.nothing")}
        </p>
      </div>

      <div className="grid flex-1 grid-cols-2 gap-3 px-4">
        <button
          onClick={act(() => send({ action: "prev" }))}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-surface-2 text-lg font-semibold active:bg-surface"
        >
          <ChevronLeft className="size-10" /> {t("present.prev")}
        </button>
        <button
          onClick={act(() => send({ action: "next" }))}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-accent text-lg font-semibold text-accent-fg active:brightness-90"
        >
          <ChevronRight className="size-10" /> {t("present.next")}
        </button>
      </div>

      {state.next ? (
        <p className="mx-4 mt-3 line-clamp-2 border-l-2 border-accent pl-3 text-sm text-muted">
          <span className="label-tech mr-2">{t("present.nextUp")}</span>
          {state.next.lines.join(" / ")}
        </p>
      ) : null}

      <div className="grid grid-cols-4 gap-2 p-4">
        {(
          [
            ["clearText", <Eraser key="i" />, t("present.clearText"), state.clearText],
            ["black", <Square key="i" />, t("present.black"), state.blackout],
            ["logo", <ImageIcon key="i" />, t("present.logo"), state.logo],
            ["clearAll", <X key="i" />, t("present.clearAll"), false],
          ] as const
        ).map(([action, icon, label, active]) => (
          <button
            key={action}
            onClick={act(() => send({ action }))}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-[11px] [&_svg]:size-5",
              active ? (action === "black" ? "border-live bg-live text-white" : "border-accent bg-accent/20 text-fg") : "border-transparent bg-surface-2 text-fg/85",
            )}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>
      {!isCloudConfigured ? <p className="px-4 pb-5 text-center text-xs text-muted">{t("remote.local")}</p> : null}
    </div>
  );
}
