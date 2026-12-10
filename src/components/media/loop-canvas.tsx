"use client";

import { useEffect, useRef } from "react";
import { drawLoopFrame, type LoopConfig } from "@/lib/loops/presets";
import { cn } from "@/lib/utils";

/**
 * Dibuja un loop generativo que llena su contenedor. Con `still` dibuja un solo
 * cuadro (miniaturas). La animación usa el reloj real, así la vista previa y la
 * salida quedan sincronizadas aunque estén en ventanas distintas.
 */
export function LoopCanvas({ config, still = false, className, maxWidth = 1920 }: { config: LoopConfig; still?: boolean; className?: string; maxWidth?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let visible = true;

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
      if (still) draw(performance.timeOrigin + 2000);
    });
    ro.observe(canvas);

    const draw = (now: number) => {
      const c = configRef.current;
      const phase = (now / 1000 / c.period) % 1;
      drawLoopFrame(ctx, canvas.width, canvas.height, phase, c);
    };

    if (still) {
      draw(performance.timeOrigin + 2000);
    } else {
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      io.observe(canvas);
      const tick = () => {
        if (visible) draw(Date.now());
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(frame);
        io.disconnect();
        ro.disconnect();
      };
    }
    return () => ro.disconnect();
  }, [still, maxWidth]);

  // Redibuja la miniatura si cambia la configuración.
  useEffect(() => {
    if (!still) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawLoopFrame(ctx, canvas.width, canvas.height, (2 / config.period) % 1, config);
  }, [config, still]);

  return <canvas ref={ref} className={cn("block h-full w-full", className)} aria-hidden />;
}
