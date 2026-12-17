"use client";

import { ChevronLeft, ChevronRight, Eraser, Image as ImageIcon, Layers, MessageSquare, Pause, Play, SlidersHorizontal, Square, Repeat, Repeat1, RotateCcw, Timer, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FloatingPanel, TransitionEditor } from "@/components/presenter/transition-editor";
import { mergeTransition, type TransitionKind } from "@/lib/live/transitions";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/misc";
import { useI18n } from "@/lib/i18n";
import { timerRemaining, useLive } from "@/lib/live/live-provider";
import { formatVideoTime, restartLiveVideo, seekLiveVideo, useVideoProgress } from "@/lib/live/video-progress";
import { cn, formatDuration, parseDuration } from "@/lib/utils";

export function useNow(intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex h-8 items-center justify-between border-b border-border px-3">
      <h2 className="label-tech flex items-center gap-2">{children}</h2>
      {right}
    </div>
  );
}

/** Sonido de los videos en la salida: silenciar y volumen. */
function VideoAudioControl() {
  const { t } = useI18n();
  const live = useLive();
  const audio = live.state.audio ?? { muted: false, volume: 1, loop: true };
  const loop = audio.loop !== false;
  const silent = audio.muted || audio.volume === 0;
  return (
    <div className="px-3 pb-3">
      <div className="flex items-center gap-2 rounded-lg bg-bg/60 px-2 py-1 ring-1 ring-border" role="group" aria-label={t("present.videoSound")}>
        <button
          type="button"
          onClick={() => live.setAudio({ ...audio, muted: !silent ? true : false, volume: audio.volume === 0 ? 1 : audio.volume })}
          aria-pressed={!silent}
          aria-label={silent ? t("present.unmute") : t("present.mute")}
          title={silent ? t("present.unmute") : t("present.mute")}
          className={cn("press flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px]", silent ? "text-muted hover:text-fg" : "text-accent")}
          data-testid="video-sound"
        >
          {silent ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          {t("present.videoSound")}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={audio.muted ? 0 : audio.volume}
          onChange={(e) => live.setAudio({ ...audio, muted: false, volume: Number(e.target.value) })}
          aria-label={t("present.volume")}
          className="min-w-0 flex-1 accent-[var(--accent)]"
        />
        <span className="w-8 text-right text-[11px] tabular-nums text-muted">{Math.round((audio.muted ? 0 : audio.volume) * 100)}%</span>
        <button
          type="button"
          onClick={() => live.setAudio({ ...audio, loop: !loop })}
          aria-pressed={loop}
          title={loop ? t("present.loopOn") : t("present.loopOff")}
          className={cn("press flex h-7 items-center gap-1 rounded-md px-2 text-[11px]", loop ? "text-accent" : "text-muted hover:text-fg")}
          data-testid="video-loop"
        >
          {loop ? <Repeat className="size-4" /> : <Repeat1 className="size-4" />}
          {loop ? t("present.loop") : t("present.once")}
        </button>
      </div>
      <VideoTimeline />
      <SoundStatus wantSound={!silent} />
    </div>
  );
}

/** Línea de tiempo del video al aire, según lo que avisa la salida. */
function VideoTimeline() {
  const { t } = useI18n();
  const p = useVideoProgress();
  const now = useNow(250);
  // Mientras se arrastra, la barra muestra el punto elegido y salta recién al soltar.
  const [drag, setDrag] = useState<number | null>(null);
  if (!p || p.duration <= 0) return null;
  const running = !p.paused && !p.ended;
  // Entre avisos se adelanta con el reloj, como mucho 1,5 s (por si el video se trabó cargando).
  const ahead = running ? Math.min(1.5, Math.max(0, now - p.at) / 1000) : 0;
  const time = drag ?? Math.min(p.duration, p.time + ahead);
  const commit = () => {
    if (drag === null) return;
    seekLiveVideo(drag);
    setDrag(null);
  };
  const pct = (time / p.duration) * 100;
  return (
    <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-bg/60 px-2 py-1.5 ring-1 ring-border" data-testid="video-timeline">
      <button
        type="button"
        onClick={restartLiveVideo}
        title={t("present.videoRestart")}
        aria-label={t("present.videoRestart")}
        className="press flex size-6 shrink-0 items-center justify-center rounded-md text-muted hover:text-fg"
        data-testid="video-restart"
      >
        <RotateCcw className="size-3.5" />
      </button>
      <span className="w-10 shrink-0 text-[11px] tabular-nums text-fg" data-testid="video-time">{formatVideoTime(time)}</span>
      <input
        type="range"
        min={0}
        max={p.duration}
        step={0.1}
        value={time}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        aria-label={t("present.videoPosition")}
        className="video-timeline min-w-0 flex-1"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
        data-testid="video-seek"
      />
      <span className="w-12 shrink-0 text-right text-[11px] tabular-nums text-muted" title={t("present.videoRemaining")}>
        {p.ended ? t("present.videoEnded") : `-${formatVideoTime(p.duration - time)}`}
      </span>
    </div>
  );
}

/** Lo que pasa con el sonido en la ventana de salida, para chequearlo sin escuchar. */
function SoundStatus({ wantSound }: { wantSound: boolean }) {
  const { t } = useI18n();
  const p = useVideoProgress();
  if (!p || p.duration <= 0) return null;
  const playing = !p.paused && !p.ended;
  let tone: "ok" | "warn" | "off" = "off";
  let text = t("present.soundChecking");
  if (p.sound === "none") {
    tone = "warn";
    text = t("present.soundNone");
  } else if (p.sound === "muted") {
    // La cabina quiere sonido pero la salida sigue en silencio: el navegador lo bloqueó.
    tone = wantSound ? "warn" : "off";
    text = wantSound ? t("present.soundBlocked") : t("present.soundMuted");
  } else if (p.sound === "on") {
    tone = playing ? "ok" : "off";
    text = playing ? t("present.soundOn") : t("present.soundPaused");
  }
  return (
    <div className="mt-1.5 flex items-center gap-2 px-1 text-[11px]" data-testid="sound-status" data-sound={p.sound} aria-live="polite">
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          tone === "ok" && "animate-pulse bg-[#30d158]",
          tone === "warn" && "bg-[var(--live)]",
          tone === "off" && "bg-muted/60",
        )}
        aria-hidden
      />
      <span className={cn(tone === "warn" ? "text-[var(--live)]" : tone === "ok" ? "text-fg" : "text-muted")}>{text}</span>
      {tone === "ok" ? <SoundBars /> : null}
    </div>
  );
}

/** Barritas animadas de "sonando". */
function SoundBars() {
  return (
    <span className="sound-bars ml-auto flex h-3 items-end gap-[2px]" aria-hidden>
      <i /><i /><i /><i />
    </span>
  );
}

const QUICK_KINDS: TransitionKind[] = ["cut", "fade", "dissolve", "through-black"];

/** Selector rápido de la transición general, como en las consolas de video. */
function TransitionQuickPicker() {
  const { t } = useI18n();
  const live = useLive();
  const spec = live.state.transition;
  const [panel, setPanel] = useState<{ x: number; y: number } | null>(null);
  const closePanel = useCallback(() => setPanel(null), []);
  const quick = QUICK_KINDS.includes(spec.kind);

  return (
    <div className="px-3 pb-3" data-tour="transitions">
      <div className="flex items-center gap-1 rounded-lg bg-bg/60 p-1 ring-1 ring-border" role="group" aria-label={t("tr.global")}>
        {QUICK_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => live.setTransition({ ...spec, kind })}
            aria-pressed={spec.kind === kind}
            className={cn(
              "press h-7 flex-1 truncate rounded-md px-1 text-[11px]",
              spec.kind === kind ? "bg-accent text-white" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            {t(`tr.k.${kind}`)}
          </button>
        ))}
        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPanel(panel ? null : { x: r.right - 300, y: r.bottom + 6 });
          }}
          aria-label={t("tr.global")}
          aria-expanded={Boolean(panel)}
          className={cn(
            "press flex h-7 items-center gap-1 rounded-md px-2 text-[11px] tabular-nums",
            !quick ? "bg-accent text-white" : "text-muted hover:bg-surface-2 hover:text-fg",
          )}
        >
          {!quick ? t(`tr.k.${spec.kind}`) : null}
          <span className={cn(!quick ? "opacity-80" : "")}>{spec.kind === "cut" ? "0" : spec.duration.toFixed(1).replace(".", ",")} s</span>
          <SlidersHorizontal className="size-3.5" />
        </button>
      </div>
      {panel ? (
        <FloatingPanel x={panel.x} y={panel.y} onClose={closePanel} label={t("tr.global")}>
          <TransitionEditor
            mode="global"
            value={spec}
            inherited={spec}
            advanced={live.state.transitionsAdvanced}
            onChange={(o) => live.setTransition(mergeTransition(spec, o))}
          />
        </FloatingPanel>
      ) : null}
    </div>
  );
}

export function OutputPanel({ onPrev, onNext, canPrev, canNext }: { onPrev: () => void; onNext: () => void; canPrev: boolean; canNext: boolean }) {
  const { t } = useI18n();
  const live = useLive();
  const s = live.state;
  const onAir = Boolean((s.slide || s.background) && !s.blackout);

  return (
    <div className="flex min-h-0 flex-col overflow-y-auto">
      {/* Salida */}
      <SectionTitle
        right={
          s.nav ? (
            <span className="truncate text-[11px] text-muted tabular-nums">
              {s.rotation ? `${t("ann.playing")} · ` : ""}
              {s.nav.index + 1}/{s.nav.total}
            </span>
          ) : null
        }
      >
        <span className={cn("size-2 rounded-full", onAir ? "tally-blink bg-live" : "bg-muted/40")} aria-hidden />
        PGM · {t("present.live")}
      </SectionTitle>
      <div className="p-3 pb-2">
        <div className={cn("overflow-hidden rounded-lg shadow-lg shadow-black/30 ring-2", onAir ? "ring-select" : "ring-border")}>
          <SlideRenderer
            slide={s.slide}
            brand={s.brand}
            background={s.background}
            blackout={s.blackout}
            logo={s.logo}
            clearText={s.clearText}
            watermark={s.watermark}
            workspaceName={s.workspaceName}
            animate
            transition={s.transition}
            transitionsAdvanced={s.transitionsAdvanced}
            countdown={s.countdown}
            stickers={s.stickers}
            lowerThird={s.lowerThird}
          />
        </div>
        {s.nav ? <p className="mt-1.5 truncate text-[12px] text-muted">{s.nav.title}</p> : null}
      </div>

      <TransitionQuickPicker />
      <VideoAudioControl />

      {/* Limpiar */}
      <div className="grid grid-cols-4 gap-1.5 px-3">
        <Button variant="danger" className="col-span-4 h-9" onClick={live.clearAll}>
          <X /> {t("present.clearAll")} <Kbd className="ml-auto">Esc</Kbd>
        </Button>
        <ClearButton active={s.clearText} onClick={live.toggleClear} icon={<Eraser />} label={t("present.clearText")} kbd="C" />
        <ClearButton active={false} disabled={!s.background} onClick={() => live.setBackground(null)} icon={<Layers />} label={t("present.clearBg")} />
        <ClearButton active={s.blackout} live onClick={live.toggleBlackout} icon={<Square />} label={t("present.black")} kbd="B" />
        <ClearButton active={s.logo} onClick={live.toggleLogo} icon={<ImageIcon />} label={t("present.logo")} kbd="L" />
      </div>

      <div className="grid grid-cols-2 gap-1.5 px-3 pt-2">
        <Button onClick={onPrev} disabled={!canPrev} className="h-11">
          <ChevronLeft /> {t("present.prev")}
        </Button>
        <Button variant="primary" onClick={onNext} disabled={!canNext} className="h-11">
          {t("present.next")} <ChevronRight />
        </Button>
      </div>

      {/* Siguiente */}
      <div className="mt-3 border-t border-border">
        <SectionTitle>
          <span className="size-2 rounded-full bg-accent" aria-hidden />
          PVW · {t("present.nextUp")}
        </SectionTitle>
        <div className="p-3">
          <div className="overflow-hidden rounded-lg ring-1 ring-border">
            <SlideRenderer slide={s.next} brand={s.brand} background={s.background} stillBackground />
          </div>
        </div>
      </div>

      <StageControls />
    </div>
  );
}

function ClearButton({
  active,
  onClick,
  icon,
  label,
  kbd,
  disabled,
  live,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  kbd?: string;
  disabled?: boolean;
  live?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={kbd ? `${label} (${kbd})` : label}
      className={cn(
        "flex h-14 flex-col items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors disabled:opacity-40 [&_svg]:size-4",
        active
          ? live
            ? "border-live bg-live text-white"
            : "border-accent bg-accent/15 text-accent"
          : "border-transparent bg-surface-2 text-fg/85 hover:bg-[color-mix(in_oklab,var(--surface-2)_85%,white)] hover:text-fg",
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function StageControls() {
  const { t } = useI18n();
  const live = useLive();
  const now = useNow();
  const timer = live.state.timer;
  const [minutes, setMinutes] = useState("5:00");
  const [message, setMessage] = useState("");
  const remaining = timerRemaining(timer, now);

  return (
    <div className="mt-1 border-t border-border">
      <SectionTitle>
        <Timer className="size-3.5" /> {t("present.timer")}
      </SectionTitle>
      <div className="space-y-2 p-3">
        <div className="flex items-center gap-2">
          <span className={cn("font-mono text-2xl tabular-nums", timer && remaining === 0 ? "text-live" : timer ? "text-fg" : "text-muted/60")}>
            {timer ? formatDuration(remaining) : "--:--"}
          </span>
          <div className="ml-auto flex gap-1">
            {!timer ? (
              <>
                <Input
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  className="h-8 w-16 text-center font-mono"
                  aria-label={t("present.timer")}
                />
                <Button size="sm" variant="primary" onClick={() => live.startTimer(parseDuration(minutes) ?? 300, "")}>
                  <Play /> {t("present.start")}
                </Button>
              </>
            ) : (
              <>
                {timer.endsAt !== null ? (
                  <Button size="sm" onClick={live.pauseTimer}>
                    <Pause /> {t("present.pause")}
                  </Button>
                ) : (
                  <Button size="sm" onClick={live.resumeTimer}>
                    <Play /> {t("present.resume")}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={live.resetTimer}>
                  {t("present.reset")}
                </Button>
              </>
            )}
          </div>
        </div>
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            live.setStageMessage(message.trim());
          }}
        >
          <div className="relative flex-1">
            <MessageSquare className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("present.messagePlaceholder")}
              className="h-8 pl-8 text-[13px]"
              aria-label={t("present.message")}
            />
          </div>
          {live.state.stageMessage ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setMessage("");
                live.setStageMessage("");
              }}
              aria-label={t("present.reset")}
            >
              <X />
            </Button>
          ) : null}
          <Button size="sm" type="submit">
            {t("present.send")}
          </Button>
        </form>
        {live.state.stageMessage ? <p className="truncate text-[12px] text-accent">▸ {live.state.stageMessage}</p> : null}
        <label className="flex items-center gap-2 text-[12px] text-muted">
          <input
            type="checkbox"
            className="accent-[var(--accent)]"
            checked={live.state.stageShowSection}
            onChange={(e) => live.setStageShowSection(e.target.checked)}
          />
          {t("present.stageSection")}
          {live.state.section ? <span className="truncate text-fg/70">· {live.state.section.title}</span> : null}
        </label>
      </div>
    </div>
  );
}
