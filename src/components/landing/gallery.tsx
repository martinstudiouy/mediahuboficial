"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type Shot = { src: string; w: number; h: number; alt: string; title: string };

const GalleryContext = createContext<((index: number, from: HTMLElement) => void) | null>(null);

/**
 * Visor de capturas a tamaño completo: flechas (y ← →) para pasar, Esc o la X
 * para cerrar, y el foco vuelve a la captura que se abrió.
 */
export function CaptureGallery({ shots, children }: { shots: Shot[]; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [index, setIndex] = useState(0);
  // La imagen grande y la precarga de las vecinas existen solo con el visor abierto,
  // así la portada no descarga los originales al cargar.
  const [isOpen, setOpen] = useState(false);

  const open = useCallback((i: number, from: HTMLElement) => {
    opener.current = from;
    setIndex(i);
    setOpen(true);
    dialog.current?.showModal();
  }, []);
  const go = useCallback((d: number) => setIndex((i) => (i + d + shots.length) % shots.length), [shots.length]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onClose = () => {
      setOpen(false);
      opener.current?.focus();
    };
    el.addEventListener("close", onClose);
    return () => el.removeEventListener("close", onClose);
  }, []);

  const shot = shots[index];
  const neighbors = [shots[(index + 1) % shots.length], shots[(index - 1 + shots.length) % shots.length]];

  return (
    <GalleryContext.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={`Captura ${index + 1} de ${shots.length}: ${shot.title}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          else if (e.key === "ArrowLeft") go(-1);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4 sm:p-8" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
          <div className="flex w-full max-w-[min(1600px,94vw)] items-center justify-between gap-4 text-sm text-white/80">
            <p>
              <span className="font-semibold text-white">{shot.title}</span>
              <span className="ml-2 tabular-nums text-white/60">
                {index + 1} / {shots.length}
              </span>
            </p>
            <button type="button" onClick={() => dialog.current?.close()} className="press rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Cerrar visor" autoFocus>
              <X className="size-5" />
            </button>
          </div>
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
            {isOpen ? (
              // eslint-disable-next-line @next/next/no-img-element -- original a tamaño completo, sin redimensionar
              <img
              key={shot.src}
              src={shot.src}
              width={shot.w}
              height={shot.h}
              alt={shot.alt}
              decoding="async"
              className="lightbox-img max-h-full w-auto max-w-[min(1600px,94vw)] rounded-xl object-contain shadow-2xl ring-1 ring-white/10"
              />
            ) : null}
            {/* Precarga las vecinas para que pasar sea instantáneo. */}
            {isOpen ? neighbors.map((n) => <link key={n.src} rel="prefetch" href={n.src} as="image" />) : null}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go(-1)} className="press flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20" aria-label="Captura anterior">
              <ChevronLeft className="size-4" /> Anterior
            </button>
            <button type="button" onClick={() => go(1)} className="press flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20" aria-label="Captura siguiente">
              Siguiente <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </dialog>
    </GalleryContext.Provider>
  );
}

/** Envuelve una captura: zoom al pasar el mouse y, al tocarla, se abre el visor. */
export function CaptureButton({ index, label, className, children }: { index: number; label: string; className?: string; children: ReactNode }) {
  const open = useContext(GalleryContext);
  return (
    <button
      type="button"
      className={`zoomable group block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${className ?? ""}`}
      onClick={(e) => open?.(index, e.currentTarget)}
    >
      <span className="sr-only">Ampliar captura: {label}. </span>
      {children}
    </button>
  );
}
