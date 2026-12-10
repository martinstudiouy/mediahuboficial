"use client";

import { useEffect, useMemo, useRef } from "react";
import { isCinematic, normalizeLoop } from "@/lib/loops/cine";
import { getSharedRenderer } from "@/lib/loops/gl-renderer";
import { drawLoopFrame, type LoopConfig } from "@/lib/loops/presets";
import { cn } from "@/lib/utils";

/** Escala interna mínima cuando el equipo no llega a 50 fps. */
const MIN_SCALE = 0.5;

/**
 * Dibuja un loop que llena su contenedor. Con `still` dibuja un solo cuadro
 * (miniaturas). La animación usa el reloj real, así la vista previa y la salida
 * quedan sincronizadas aunque estén en ventanas distintas.
 *
 * Los loops cinematográficos se dibujan con el renderizador WebGL2 compartido y
 * se copian a este canvas. Si el equipo baja de 50 fps, la resolución interna
 * baja sola (y se avisa con `onScale`). Sin WebGL2 se usa el estilo 2D parecido.
 */
export function LoopCanvas({
  config,
  still = false,
  className,
  maxWidth = 1920,
  onScale,
}: {
  config: LoopConfig;
  still?: boolean;
  className?: string;
  maxWidth?: number;
  onScale?: (scale: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const normalized = useMemo(() => normalizeLoop(config), [config]);
  const configRef = useRef(normalized);
  const onScaleRef = useRef(onScale);
  const drawRef = useRef<(phase: number) => void>(() => {});
  useEffect(() => {
    configRef.current = normalized;
    onScaleRef.current = onScale;
  }, [normalized, onScale]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let visible = true;
    let scale = 1;

    const draw = (phase: number) => {
      const c = configRef.current;
      const gl = isCinematic(c) ? getSharedRenderer() : null;
      if (gl && isCinematic(c)) {
        const w = Math.max(16, Math.round(canvas.width * scale));
        const h = Math.max(9, Math.round(canvas.height * scale));
        gl.render(c, phase, w, h);
        gl.blit(ctx, w, h);
      } else {
        drawLoopFrame(ctx, canvas.width, canvas.height, phase, c);
      }
    };
    drawRef.current = draw;
    const stillPhase = () => (2 / configRef.current.period) % 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(16, Math.min(maxWidth, Math.round(rect.width * dpr)));
      canvas.width = w;
      canvas.height = Math.max(9, Math.round((w * rect.height) / Math.max(rect.width, 1)));
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (still) draw(stillPhase());
    });
    ro.observe(canvas);

    if (still) {
      draw(stillPhase());
      return () => ro.disconnect();
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);
    // Medición de fluidez: ventanas de 90 cuadros, después de 1 s de calentamiento.
    let last = 0;
    let frames = 0;
    let acc = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const c = configRef.current;
      if (visible && document.visibilityState === "visible") {
        draw((Date.now() / 1000 / c.period) % 1);
        if (isCinematic(c) && last && now - started > 1000) {
          acc += now - last;
          frames += 1;
          if (frames >= 90) {
            const fps = 1000 / (acc / frames);
            if (fps < 50 && scale > MIN_SCALE) {
              scale = Math.max(MIN_SCALE, Math.round(scale * 0.8 * 100) / 100);
              onScaleRef.current?.(scale);
            }
            frames = 0;
            acc = 0;
          }
        }
        last = now;
      } else {
        last = 0;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
    };
  }, [still, maxWidth]);

  // Redibuja la miniatura si cambia la configuración.
  useEffect(() => {
    if (still) drawRef.current((2 / normalized.period) % 1);
  }, [normalized, still]);

  return <canvas ref={ref} className={cn("block h-full w-full", className)} aria-hidden data-loop={normalized.cine ? "cine" : "classic"} />;
}
