"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type MenuEntry =
  | { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean; hint?: string }
  | { label: string; icon?: ReactNode; submenu: MenuEntry[] }
  | "separator";

/** Menú contextual flotante (clic derecho o botón "…"). Se cierra con Escape o al hacer clic afuera. */
export function ContextMenu({ x, y, entries, onClose }: { x: number; y: number; entries: MenuEntry[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [open, setOpen] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.min(x, window.innerWidth - r.width - 8), y: Math.min(y, window.innerHeight - r.height - 8) });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  return createPortal(
    <div ref={ref} role="menu" className="fixed z-50 min-w-48 rounded-lg border border-border bg-surface-2 p-1 shadow-2xl" style={{ left: pos.x, top: pos.y }}>
      {entries.map((entry, i) =>
        entry === "separator" ? (
          <div key={i} className="my-1 h-px bg-border" />
        ) : "submenu" in entry ? (
          <div key={i} className="relative" onPointerEnter={() => setOpen(i)} onPointerLeave={() => setOpen(null)}>
            <button role="menuitem" className="menu-item" onClick={() => setOpen(open === i ? null : i)} aria-haspopup="menu" aria-expanded={open === i}>
              {entry.icon}
              <span className="flex-1">{entry.label}</span>
              <ChevronRight className="size-3.5 text-muted" />
            </button>
            {open === i ? (
              <Submenu
                entries={entry.submenu}
                onClose={onClose}
              />
            ) : null}
          </div>
        ) : (
          <button
            key={i}
            role="menuitem"
            disabled={entry.disabled}
            className={cn("menu-item", entry.danger && "text-live")}
            onClick={() => {
              entry.onSelect();
              onClose();
            }}
          >
            {entry.icon}
            <span className="flex-1">{entry.label}</span>
            {entry.hint ? <span className="text-[11px] text-muted">{entry.hint}</span> : null}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}

/** Submenú que se acomoda para quedar siempre dentro de la ventana (izquierda/derecha y arriba/abajo). */
function Submenu({ entries, onClose }: { entries: MenuEntry[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ flip: boolean; dy: number }>({ flip: false, dy: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const flip = r.right > window.innerWidth - 8;
    const dy = Math.min(0, window.innerHeight - 8 - r.bottom);
    setPlace({ flip, dy: Math.max(dy, 8 - r.top) });
  }, []);

  return (
    <div
      ref={ref}
      role="menu"
      className={cn(
        "absolute top-0 z-50 max-h-72 min-w-44 overflow-y-auto rounded-lg border border-border bg-surface-2 p-1 shadow-2xl",
        place.flip ? "right-full" : "left-full",
      )}
      style={{ transform: `translateY(${place.dy}px)` }}
    >
      {entries.map((sub, j) =>
        sub === "separator" ? (
          <div key={j} className="my-1 h-px bg-border" />
        ) : "onSelect" in sub ? (
          <button
            key={j}
            role="menuitem"
            disabled={sub.disabled}
            className="menu-item"
            onClick={() => {
              sub.onSelect();
              onClose();
            }}
          >
            {sub.icon}
            <span className="flex-1 truncate">{sub.label}</span>
          </button>
        ) : null,
      )}
    </div>
  );
}
