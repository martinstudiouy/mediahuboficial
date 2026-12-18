"use client";

import { Maximize, Settings2, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { listCameras } from "@/components/output/camera-feed";
import { BrandFonts } from "@/lib/brand/store";
import { useI18n } from "@/lib/i18n";
import type { LiveState, OutputOverlay } from "@/lib/live/types";
import { DEFAULT_AUDIO, unlockAudio, useAudioBlocked, VideoAudioProvider } from "@/lib/live/video-audio";
import { cn } from "@/lib/utils";

export const NORMAL_OVERLAY: OutputOverlay = { bg: "normal", lyrics: "normal", ann: "show" };

/** Lee y guarda las opciones de una pantalla en este equipo. */
export function readOverlay(key: string, fallback: OutputOverlay): OutputOverlay {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<OutputOverlay>) } : fallback;
  } catch {
    return fallback;
  }
}
export function saveOverlay(key: string, overlay: OutputOverlay): void {
  try {
    localStorage.setItem(key, JSON.stringify(overlay));
  } catch {
    // sin almacenamiento: vale solo mientras esté abierta
  }
}

/**
 * Pantalla de salida a pantalla completa: la usan la ventana del proyector, las pantallas
 * con enlace (TV, otra PC) y OBS. Dibuja el estado en vivo con las opciones de esta pantalla.
 */
export function OutputScreen({
  state,
  overlay,
  onOverlayChange,
  chrome = true,
  transparent = false,
  notice,
}: {
  state: LiveState;
  overlay: OutputOverlay;
  /** Si está, aparece el engranaje de opciones de esta pantalla. */
  onOverlayChange?: (o: OutputOverlay) => void;
  /** Botones de pantalla completa y avisos (OBS no los quiere). */
  chrome?: boolean;
  /** Fondo de la página transparente (OBS). */
  transparent?: boolean;
  notice?: ReactNode;
}) {
  const { t } = useI18n();
  const [fullscreen, setFullscreen] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Oculta el cursor tras 2 s sin movimiento (no mientras están abiertas las opciones).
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

  const audioBlocked = useAudioBlocked();
  // Cualquier toque en la salida habilita el sonido si el navegador lo había bloqueado.
  useEffect(() => {
    const onTouch = () => unlockAudio();
    window.addEventListener("pointerdown", onTouch);
    window.addEventListener("keydown", onTouch);
    return () => {
      window.removeEventListener("pointerdown", onTouch);
      window.removeEventListener("keydown", onTouch);
    };
  }, []);

  // OBS: la página entera transparente.
  useEffect(() => {
    if (!transparent) return;
    const html = document.documentElement;
    const prev = [html.style.background, document.body.style.background];
    html.style.background = "transparent";
    document.body.style.background = "transparent";
    return () => {
      html.style.background = prev[0];
      document.body.style.background = prev[1];
    };
  }, [transparent]);

  const enterFullscreen = () => void rootRef.current?.requestFullscreen?.().catch(() => undefined);

  useEffect(() => {
    if (!chrome) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "f" || e.key === "F") && !(e.target instanceof HTMLSelectElement)) enterFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chrome]);

  const slide = overlay.ann === "hide" && state.slide?.kind === "announcement" ? null : state.slide;
  const showUi = chrome && (!cursorHidden || settingsOpen);

  return (
    <div
      ref={rootRef}
      className={cn("fixed inset-0 flex items-center justify-center", transparent ? "bg-transparent" : "bg-black")}
      style={{ cursor: cursorHidden && !settingsOpen ? "none" : "default" }}
      onDoubleClick={chrome ? () => (document.fullscreenElement ? void document.exitFullscreen() : enterFullscreen()) : undefined}
      data-testid="output-screen"
    >
      {/* Mantiene 16:9 centrado en cualquier pantalla. */}
      <div className="h-full max-h-[calc(100vw*9/16)] w-full max-w-[calc(100vh*16/9)]">
        <BrandFonts brand={state.brand} />
        <VideoAudioProvider audio={state.audio ?? DEFAULT_AUDIO}>
          <SlideRenderer
            slide={slide}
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
            lowerThird={state.lowerThird}
            overlay={overlay.bg === "normal" && overlay.lyrics === "normal" ? null : overlay}
            className="h-full"
          />
        </VideoAudioProvider>
      </div>
      {audioBlocked && chrome ? (
        <button
          onClick={unlockAudio}
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[linear-gradient(135deg,#6E4BFF,#FF7A59)] px-5 py-2.5 text-[14px] font-semibold text-white shadow-2xl"
          data-testid="unlock-audio"
        >
          <Volume2 className="size-4" /> {t("present.enableSound")}
        </button>
      ) : null}
      {showUi && !fullscreen ? (
        <button
          onClick={enterFullscreen}
          className="absolute left-1/2 top-6 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-[13px] text-white/70 hover:text-white"
        >
          <Maximize className="size-4" /> {t("present.fullscreenHint")}
        </button>
      ) : null}
      {showUi && onOverlayChange ? (
        <OverlaySettings overlay={overlay} onChange={onOverlayChange} open={settingsOpen} onOpenChange={setSettingsOpen} />
      ) : null}
      {chrome && notice && !cursorHidden ? <div className="absolute bottom-6 text-center text-sm text-white/50">{notice}</div> : null}
    </div>
  );
}

const BG_OPTIONS: OutputOverlay["bg"][] = ["normal", "camera", "green", "transparent"];

/** Engranaje con las opciones de esta pantalla: fondo, cámara, letras y anuncios. */
function OverlaySettings({
  overlay,
  onChange,
  open,
  onOpenChange,
}: {
  overlay: OutputOverlay;
  onChange: (o: OutputOverlay) => void;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { t } = useI18n();
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    if (!open || overlay.bg !== "camera") return;
    // Los nombres aparecen tras dar permiso; se vuelve a pedir la lista al rato.
    const load = () => void listCameras().then(setCameras);
    load();
    const t2 = setTimeout(load, 1500);
    return () => clearTimeout(t2);
  }, [open, overlay.bg]);

  if (!open) {
    return (
      <button
        onClick={() => onOpenChange(true)}
        className="absolute right-5 top-5 grid size-10 place-items-center rounded-full border border-white/20 bg-black/70 text-white/70 transition hover:rotate-45 hover:text-white"
        aria-label={t("output.settings")}
        title={t("output.settings")}
        data-testid="output-settings"
      >
        <Settings2 className="size-5" />
      </button>
    );
  }
  const seg = (active: boolean) =>
    cn(
      "rounded-full px-3 py-1.5 text-[13px] transition",
      active ? "bg-[linear-gradient(135deg,#6E4BFF,#8a6bff)] font-semibold text-white" : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white",
    );
  return (
    <div
      className="absolute right-5 top-5 w-[320px] rounded-2xl border border-white/10 bg-[#15141E]/95 p-4 text-white shadow-2xl backdrop-blur"
      onDoubleClick={(e) => e.stopPropagation()}
      data-testid="output-settings-panel"
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="font-semibold">{t("output.settings")}</p>
        <button onClick={() => onOpenChange(false)} className="text-white/60 hover:text-white" aria-label={t("common.close")}>
          <X className="size-4" />
        </button>
      </div>
      <p className="mb-1.5 text-[12px] uppercase tracking-wide text-white/45">{t("output.bg")}</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {BG_OPTIONS.map((bg) => (
          <button key={bg} className={seg(overlay.bg === bg)} onClick={() => onChange({ ...overlay, bg })} data-testid={`overlay-bg-${bg}`}>
            {t(`output.bg.${bg}`)}
          </button>
        ))}
      </div>
      {overlay.bg === "camera" ? (
        <select
          className="mb-3 w-full rounded-lg border border-white/10 bg-[#1E1C2A] px-2 py-1.5 text-[13px]"
          value={overlay.camera ?? ""}
          onChange={(e) => onChange({ ...overlay, camera: e.target.value || undefined })}
          data-testid="overlay-camera"
        >
          <option value="">{t("output.cameraDefault")}</option>
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      ) : null}
      <p className="mb-1.5 text-[12px] uppercase tracking-wide text-white/45">{t("output.lyrics")}</p>
      <div className="mb-3 flex gap-1.5">
        {(["normal", "lower"] as const).map((l) => (
          <button key={l} className={seg(overlay.lyrics === l)} onClick={() => onChange({ ...overlay, lyrics: l })} data-testid={`overlay-lyrics-${l}`}>
            {t(`output.lyrics.${l}`)}
          </button>
        ))}
      </div>
      <p className="mb-1.5 text-[12px] uppercase tracking-wide text-white/45">{t("output.ann")}</p>
      <div className="flex gap-1.5">
        {(["show", "hide"] as const).map((a) => (
          <button key={a} className={seg(overlay.ann === a)} onClick={() => onChange({ ...overlay, ann: a })} data-testid={`overlay-ann-${a}`}>
            {t(`output.ann.${a}`)}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[12px] leading-snug text-white/45">{t("output.settingsHint")}</p>
    </div>
  );
}
