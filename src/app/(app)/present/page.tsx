"use client";

import { Maximize } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { BrandFonts } from "@/lib/brand/store";
import { useI18n } from "@/lib/i18n";
import { useLiveReceiver } from "@/lib/live/use-live-receiver";

/**
 * Ventana de salida para el proyector. No tiene lógica: dibuja el estado en vivo que
 * publica el operador por BroadcastChannel (y lo recupera de localStorage al recargar).
 */
export default function PresentPage() {
  const { t } = useI18n();
  const { state } = useLiveReceiver();
  const [fullscreen, setFullscreen] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    document.title = "Mediahub · Salida";
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  // Oculta el cursor tras 2 s sin movimiento.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onMove = () => {
      setCursorHidden(false);
      clearTimeout(timer);
      timer = setTimeout(() => setCursorHidden(true), 2000);
    };
    window.addEventListener("mousemove", onMove);
    onMove();
    return () => {
      window.removeEventListener("mousemove", onMove);
      clearTimeout(timer);
    };
  }, []);

  const enterFullscreen = () => void rootRef.current?.requestFullscreen?.().catch(() => undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") enterFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 flex items-center justify-center bg-black"
      style={{ cursor: cursorHidden ? "none" : "default" }}
      onDoubleClick={() => (document.fullscreenElement ? void document.exitFullscreen() : enterFullscreen())}
    >
      {/* Mantiene 16:9 centrado en cualquier pantalla. */}
      <div className="h-full max-h-[calc(100vw*9/16)] w-full max-w-[calc(100vh*16/9)]">
        <BrandFonts brand={state.brand} />
        <SlideRenderer
          slide={state.slide}
          brand={state.brand}
          blackout={state.blackout}
          logo={state.logo}
          clearText={state.clearText}
          watermark={state.watermark}
          workspaceName={state.workspaceName}
          background={state.background}
          animate
          transition={state.transition}
          transitionsAdvanced={state.transitionsAdvanced}
          countdown={state.countdown}
          stickers={state.stickers}
          className="h-full"
        />
      </div>
      {!fullscreen && !cursorHidden ? (
        <button
          onClick={enterFullscreen}
          className="absolute left-1/2 top-6 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-[13px] text-white/70 hover:text-white"
        >
          <Maximize className="size-4" /> {t("present.fullscreenHint")}
        </button>
      ) : null}
      {state.updatedAt === 0 && !cursorHidden ? (
        <p className="absolute bottom-6 text-sm text-white/40">{t("present.waiting")}</p>
      ) : null}
    </div>
  );
}
