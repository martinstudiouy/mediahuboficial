"use client";

import {
  ChevronDown,
  Circle,
  Diamond,
  ImagePlus,
  Minus,
  Redo2,
  Shapes,
  Square,
  Star,
  Sticker as StickerIcon,
  Triangle,
  Type,
  Undo2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { StickerArt } from "@/components/scene/sticker";
import type { BrandKitData } from "@/lib/brand/kit";
import {
  boxOf,
  duplicate,
  moveBy,
  newImage,
  newShape,
  newSticker,
  newText,
  paste,
  remove,
  reorder,
  snap,
  type Guide,
  type TextPreset,
} from "@/lib/design/ops";
import type { Design, DesignElement, ShapeKind } from "@/lib/design/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { STICKERS } from "@/lib/scene/stickers";
import { useMediaUrl } from "@/lib/media/store";
import { cn } from "@/lib/utils";
import { designFont, ElementContent, elementBoxStyle } from "./design-layer";
import { DesignInspector } from "./design-inspector";

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const HANDLE_POS: Record<Handle, CSSProperties> = {
  nw: { left: 0, top: 0, cursor: "nwse-resize" },
  n: { left: "50%", top: 0, cursor: "ns-resize" },
  ne: { left: "100%", top: 0, cursor: "nesw-resize" },
  e: { left: "100%", top: "50%", cursor: "ew-resize" },
  se: { left: "100%", top: "100%", cursor: "nwse-resize" },
  s: { left: "50%", top: "100%", cursor: "ns-resize" },
  sw: { left: 0, top: "100%", cursor: "nesw-resize" },
  w: { left: 0, top: "50%", cursor: "ew-resize" },
};

interface Drag {
  mode: "move" | "resize" | "rotate";
  rect: DOMRect;
  startX: number;
  startY: number;
  orig: Design;
  ids: string[];
  handle?: Handle;
  last: Design | null;
}

export interface EditorImage {
  id: string;
  name: string;
}

interface Props {
  value: Design;
  onChange: (next: Design) => void;
  brand: BrandKitData;
  /** Lo que va debajo del diseño (fondo de la diapositiva). */
  backdrop: ReactNode;
  images: EditorImage[];
  /** Sube una imagen a la biblioteca y devuelve su id. */
  onUpload: (file: File) => Promise<string | null>;
  /** Botones extra de la barra (plantillas, guardar como plantilla…). */
  toolbarExtra?: ReactNode;
  /** Controles extra del panel (fondo de la diapositiva, borrar…). */
  panelExtra?: ReactNode;
}

/** Reloj para agrupar cambios seguidos en un solo paso de deshacer. */
function clockMs(): number {
  return Date.now();
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Editor de diseño libre tipo Canva: lienzo 16:9, capas, imán, atajos y deshacer. */
export function DesignEditor({ value, onChange, brand, backdrop, images, onUpload, toolbarExtra, panelExtra }: Props) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const clipRef = useRef<DesignElement[]>([]);
  const lastPatchRef = useRef<{ key: string; at: number } | null>(null);
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [transient, setTransient] = useState<Design | null>(null);
  const [pending, setPending] = useState<Design | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [menu, setMenu] = useState<null | "text" | "shape" | "image" | "sticker">(null);

  // Lo guardado tarda un instante en volver de la base: mientras, se muestra lo último confirmado.
  const valueKey = useMemo(() => JSON.stringify(value), [value]);
  const pendingKey = useMemo(() => (pending ? JSON.stringify(pending) : null), [pending]);
  if (pending && pendingKey === valueKey) setPending(null);
  const current = transient ?? pending ?? value;
  const sel = current.filter((e) => selected.includes(e.id));

  const commit = (next: Design, coalesce?: string) => {
    const now = clockMs();
    const last = lastPatchRef.current;
    const merge = coalesce && last && last.key === coalesce && now - last.at < 800;
    lastPatchRef.current = coalesce ? { key: coalesce, at: now } : null;
    if (!merge) {
      setPast((p) => [...p.slice(-59), current]);
      setFuture([]);
    }
    setTransient(null);
    setPending(next);
    onChange(next);
  };

  const undo = () => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [current, ...f].slice(0, 60));
    lastPatchRef.current = null;
    setPending(prev);
    onChange(prev);
  };
  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, current]);
    lastPatchRef.current = null;
    setPending(next);
    onChange(next);
  };

  const add = (el: DesignElement) => {
    commit([...current, el]);
    setSelected([el.id]);
    setMenu(null);
    canvasRef.current?.focus();
  };

  // Cerrar menús al tocar afuera.
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("[data-design-menu]")) setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [menu]);

  // ── Punteros ──
  const pointToPct = (rect: DOMRect, e: { clientX: number; clientY: number }) => ({
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100,
  });

  const startDrag = (e: ReactPointerEvent, mode: Drag["mode"], ids: string[], handle?: Handle) => {
    const canvas = canvasRef.current;
    if (!canvas || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    canvas.focus();
    const rect = canvas.getBoundingClientRect();
    const p = pointToPct(rect, e);
    dragRef.current = { mode, rect, startX: p.x, startY: p.y, orig: current, ids, handle, last: null };
    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const q = pointToPct(d.rect, ev);
      let next: Design;
      let g: Guide[] = [];
      if (d.mode === "move") {
        let dx = q.x - d.startX;
        let dy = q.y - d.startY;
        if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15 && !d.last) return;
        const movable = d.ids.filter((id) => !d.orig.find((x) => x.id === id)?.locked);
        if (!movable.length) return;
        const moved = moveBy(d.orig, movable, dx, dy);
        if (!ev.altKey) {
          const box = boxOf(moved.filter((x) => movable.includes(x.id)))!;
          const others = d.orig.filter((x) => !movable.includes(x.id) && !x.hidden);
          const s = snap(box, others, 0.8);
          dx += s.dx;
          dy += s.dy;
          g = s.guides;
        }
        next = moveBy(d.orig, movable, dx, dy);
      } else if (d.mode === "resize") {
        const el = d.orig.find((x) => x.id === d.ids[0]);
        if (!el || el.locked) return;
        next = d.orig.map((x) => (x.id === el.id ? { ...x, ...resizeBox(el, d.handle!, q, ev.shiftKey) } : x));
      } else {
        const el = d.orig.find((x) => x.id === d.ids[0]);
        if (!el || el.locked) return;
        const cx = ((el.x + el.w / 2) / 100) * d.rect.width;
        const cy = ((el.y + el.h / 2) / 100) * d.rect.height;
        const px = (q.x / 100) * d.rect.width;
        const py = (q.y / 100) * d.rect.height;
        let deg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
        deg = ((deg % 360) + 360) % 360;
        const step = 15;
        const nearest = Math.round(deg / step) * step;
        if (ev.shiftKey || Math.abs(deg - nearest) < 3) deg = nearest;
        if (deg > 180) deg -= 360;
        next = d.orig.map((x) => (x.id === el.id ? { ...x, rotation: Math.round(deg) } : x));
      }
      d.last = next;
      setTransient(next);
      setGuides(g);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const d = dragRef.current;
      dragRef.current = null;
      setGuides([]);
      if (d?.last) commit(d.last);
      else setTransient(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Al tocar otra cosa mientras se escribe: primero se guarda el texto (blur).
  const finishEditing = () => {
    const a = document.activeElement as HTMLElement | null;
    if (a?.isContentEditable) a.blur();
  };

  const onElementDown = (e: ReactPointerEvent, el: DesignElement) => {
    if (editing === el.id) return;
    if (editing) {
      // Se guarda el texto y se elige la capa; el arrastre empieza en el próximo toque.
      finishEditing();
      setSelected([el.id]);
      e.stopPropagation();
      return;
    }
    let ids = selected;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      ids = selected.includes(el.id) ? selected.filter((x) => x !== el.id) : [...selected, el.id];
      setSelected(ids);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!selected.includes(el.id)) {
      ids = [el.id];
      setSelected(ids);
    }
    startDrag(e, "move", ids);
  };

  // ── Teclado ──
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (editing) {
      if (e.key === "Escape") {
        e.preventDefault();
        setEditing(null);
      }
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    if (mod && k === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && k === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && k === "a") {
      e.preventDefault();
      setSelected(current.filter((x) => !x.hidden).map((x) => x.id));
      return;
    }
    if (mod && k === "v" && clipRef.current.length) {
      e.preventDefault();
      const r = paste(current, clipRef.current);
      commit(r.design);
      setSelected(r.ids);
      return;
    }
    if (!selected.length) return;
    if (mod && (k === "c" || k === "x")) {
      e.preventDefault();
      clipRef.current = sel.map((x) => ({ ...x }));
      if (k === "x") {
        commit(remove(current, selected));
        setSelected([]);
      }
      return;
    }
    if (mod && k === "d") {
      e.preventDefault();
      const r = duplicate(current, selected);
      commit(r.design);
      setSelected(r.ids);
      return;
    }
    if (mod && (e.key === "]" || e.key === "[")) {
      e.preventDefault();
      commit(reorder(current, selected, e.key === "]" ? (e.shiftKey ? "front" : "forward") : e.shiftKey ? "back" : "backward"));
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      commit(remove(current, selected));
      setSelected([]);
      return;
    }
    if (e.key === "Escape") {
      setSelected([]);
      return;
    }
    if (e.key === "Enter" && sel.length === 1 && sel[0].type === "text" && !sel[0].locked) {
      e.preventDefault();
      setEditing(sel[0].id);
      return;
    }
    const step = e.shiftKey ? 5 : 0.5;
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (arrows[e.key]) {
      e.preventDefault();
      commit(moveBy(current, selected, ...arrows[e.key]), "nudge");
    }
  };

  const one = sel.length === 1 ? sel[0] : null;

  return (
    <div className="grid min-h-0 flex-1 gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_340px]" data-testid="design-editor">
      <div className="flex min-w-0 flex-col gap-3">
        {/* Barra */}
        <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label={t("design.toolbar")}>
          <MenuButton open={menu === "text"} onToggle={() => setMenu(menu === "text" ? null : "text")} icon={<Type />} label={t("design.text")} testId="design-add-text">
            {(["title", "subtitle", "body"] as TextPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                className="block w-full rounded-md px-3 py-2 text-left hover:bg-surface-2"
                onClick={() => add(newText(p, t(`design.default.${p}` as MessageKey)))}
                data-text-preset={p}
              >
                <span className={cn(p === "title" ? "text-lg font-extrabold" : p === "subtitle" ? "text-sm font-semibold" : "text-xs")}>{t(`design.text.${p}` as MessageKey)}</span>
              </button>
            ))}
          </MenuButton>
          <MenuButton open={menu === "shape"} onToggle={() => setMenu(menu === "shape" ? null : "shape")} icon={<Shapes />} label={t("design.shapes")} testId="design-add-shape">
            <div className="grid grid-cols-3 gap-1.5 p-1">
              {(
                [
                  ["rect", <Square key="r" />],
                  ["ellipse", <Circle key="e" />],
                  ["triangle", <Triangle key="t" />],
                  ["diamond", <Diamond key="d" />],
                  ["star", <Star key="s" />],
                  ["line", <Minus key="l" />],
                ] as Array<[ShapeKind, ReactNode]>
              ).map(([kind, icon]) => (
                <button
                  key={kind}
                  type="button"
                  className="flex size-12 items-center justify-center rounded-md bg-surface-2 text-accent-2 hover:bg-accent/20 [&_svg]:size-6"
                  onClick={() => add(newShape(kind, brand.palette.primary || "#6E4BFF"))}
                  aria-label={t(`design.shape.${kind}` as MessageKey)}
                  title={t(`design.shape.${kind}` as MessageKey)}
                  data-shape={kind}
                >
                  {icon}
                </button>
              ))}
            </div>
          </MenuButton>
          <MenuButton open={menu === "image"} onToggle={() => setMenu(menu === "image" ? null : "image")} icon={<ImagePlus />} label={t("design.image")} testId="design-add-image" wide>
            <ImagePicker images={images} onPick={(id, aspect) => add(newImage(id, aspect))} onUpload={onUpload} />
          </MenuButton>
          <MenuButton open={menu === "sticker"} onToggle={() => setMenu(menu === "sticker" ? null : "sticker")} icon={<StickerIcon />} label={t("design.stickers")} testId="design-add-sticker" wide>
            <div className="grid max-h-72 grid-cols-5 gap-1.5 overflow-y-auto p-1">
              {STICKERS.map((s) => {
                const label = t(`sticker.${s.id}` as MessageKey);
                return (
                  <button
                    key={s.id}
                    type="button"
                    title={label}
                    aria-label={label}
                    className="press flex aspect-square items-center justify-center rounded-md bg-surface-2/60 p-1 hover:ring-1 hover:ring-accent"
                    onClick={() => add(newSticker(s.id, s.kind === "text" ? label : undefined, s.kind === "text"))}
                    data-sticker-pick={s.id}
                  >
                    {s.kind === "text" ? <StickerArt def={s} text={label} style={{ fontSize: 8 }} /> : <StickerArt def={s} className="size-full" />}
                  </button>
                );
              })}
            </div>
          </MenuButton>
          <span className="mx-1 h-6 w-px bg-border" aria-hidden />
          <ToolButton onClick={undo} disabled={!past.length} label={t("design.undo")} kbd="Ctrl+Z">
            <Undo2 />
          </ToolButton>
          <ToolButton onClick={redo} disabled={!future.length} label={t("design.redo")} kbd="Ctrl+Shift+Z">
            <Redo2 />
          </ToolButton>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">{toolbarExtra}</div>
        </div>

        {/* Lienzo */}
        <div
          ref={canvasRef}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg !== undefined) {
              if (editing) finishEditing();
              setSelected([]);
            }
          }}
          className="design-canvas relative aspect-video w-full touch-none select-none overflow-hidden rounded-xl shadow-xl shadow-black/40 outline-none ring-accent/60 [container-type:size] focus-visible:ring-2"
          aria-label={t("design.canvas")}
          data-testid="design-canvas"
        >
          <div className="pointer-events-none absolute inset-0">{backdrop}</div>
          <div className="absolute inset-0" data-canvas-bg />
          {current.map((el) =>
            el.hidden ? null : (
              <div
                key={el.id}
                className={cn("group absolute", el.locked ? "cursor-default" : "cursor-move")}
                style={{ ...elementBoxStyle(el), opacity: 1 }}
                onPointerDown={(e) => onElementDown(e, el)}
                onDoubleClick={() => el.type === "text" && !el.locked && setEditing(el.id)}
                data-el-id={el.id}
                data-el-type={el.type}
                data-selected={selected.includes(el.id) ? "true" : undefined}
              >
                <div className="h-full w-full" style={{ opacity: editing === el.id ? 0 : el.opacity }}>
                  <ElementContent el={el} brand={brand} />
                </div>
                {editing === el.id ? (
                  <InlineText
                    el={el}
                    brand={brand}
                    onDone={(text) => {
                      setEditing(null);
                      if (text !== el.text) commit(current.map((x) => (x.id === el.id ? { ...x, text } : x)));
                      canvasRef.current?.focus();
                    }}
                  />
                ) : null}
                <span
                  className={cn(
                    "pointer-events-none absolute -inset-px rounded-[2px]",
                    selected.includes(el.id) ? "ring-2 ring-accent" : "ring-accent/50 group-hover:ring-1",
                    el.locked && selected.includes(el.id) && "ring-muted",
                  )}
                  aria-hidden
                />
                {one?.id === el.id && !el.locked && editing !== el.id ? (
                  <>
                    {HANDLES.map((h) => (
                      <span
                        key={h}
                        className="absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-white shadow"
                        style={HANDLE_POS[h]}
                        onPointerDown={(e) => startDrag(e, "resize", [el.id], h)}
                        data-handle={h}
                      />
                    ))}
                    <span
                      className="absolute left-1/2 top-0 z-10 flex size-5 -translate-x-1/2 -translate-y-[170%] cursor-grab items-center justify-center rounded-full border-2 border-accent bg-white text-[10px] text-accent shadow"
                      onPointerDown={(e) => startDrag(e, "rotate", [el.id])}
                      title={t("design.rotate")}
                      data-handle="rotate"
                    >
                      ↻
                    </span>
                  </>
                ) : null}
              </div>
            ),
          )}
          {guides.map((g, i) =>
            g.axis === "x" ? (
              <span key={i} className="pointer-events-none absolute inset-y-0 w-px bg-[#FF4D8D]" style={{ left: `${g.at}%` }} data-guide="x" />
            ) : (
              <span key={i} className="pointer-events-none absolute inset-x-0 h-px bg-[#FF4D8D]" style={{ top: `${g.at}%` }} data-guide="y" />
            ),
          )}
        </div>
        <p className="text-[11px] text-muted">{t("design.hint")}</p>
      </div>

      <DesignInspector
        design={current}
        selected={selected}
        onSelect={(ids) => setSelected(ids)}
        onCommit={commit}
        brand={brand}
        images={images}
        extra={panelExtra}
      />
    </div>
  );
}

/** Nuevo tamaño al arrastrar un tirador (sin considerar la rotación). */
function resizeBox(el: DesignElement, handle: Handle, q: { x: number; y: number }, shift: boolean): Partial<DesignElement> {
  const min = 1.5;
  let { x, y, w, h } = el;
  const right = el.x + el.w;
  const bottom = el.y + el.h;
  if (handle.includes("e")) w = Math.max(min, q.x - x);
  if (handle.includes("s")) h = Math.max(min, q.y - y);
  if (handle.includes("w")) {
    x = Math.min(q.x, right - min);
    w = right - x;
  }
  if (handle.includes("n")) {
    y = Math.min(q.y, bottom - min);
    h = bottom - y;
  }
  const corner = handle.length === 2;
  const keepRatio = corner && (el.type !== "shape" || shift) && el.shape !== "line";
  const out: Partial<DesignElement> = {};
  if (keepRatio) {
    const s = Math.max(w / el.w, h / el.h);
    w = el.w * s;
    h = el.h * s;
    if (handle.includes("w")) x = right - w;
    if (handle.includes("n")) y = bottom - h;
    if (el.type === "text") out.size = r2(clamp((el.size ?? 6) * s, 1, 60));
  }
  return { ...out, x: r2(x), y: r2(y), w: r2(w), h: r2(h) };
}

/** Edición del texto sobre el lienzo (doble clic). */
function InlineText({ el, brand, onDone }: { el: DesignElement; brand: BrandKitData; onDone: (text: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.innerText = el.text ?? "";
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const s = window.getSelection();
    s?.removeAllRanges();
    s?.addRange(range);
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style: CSSProperties = {
    fontFamily: designFont(el.font, brand),
    fontSize: `${el.size ?? 6}cqh`,
    fontWeight: el.weight ?? 600,
    fontStyle: el.italic ? "italic" : undefined,
    color: el.color ?? "#fff",
    textAlign: el.align ?? "center",
    lineHeight: el.lineHeight ?? 1.15,
    letterSpacing: el.letterSpacing ? `${el.letterSpacing}em` : undefined,
    textTransform: el.uppercase ? "uppercase" : undefined,
  };
  return (
    <div className="absolute inset-0 flex flex-col justify-center" onPointerDown={(e) => e.stopPropagation()}>
      <div
        ref={ref}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        className="w-full cursor-text whitespace-pre-wrap break-words bg-accent/10 outline-none"
        style={style}
        onBlur={(e) => onDone(e.currentTarget.innerText.replace(/\n$/, ""))}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            (e.currentTarget as HTMLElement).blur();
          }
        }}
        data-testid="inline-text"
      />
    </div>
  );
}

function ToolButton({ onClick, disabled, label, kbd, children }: { onClick: () => void; disabled?: boolean; label: string; kbd?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={kbd ? `${label} (${kbd})` : label}
      className="press flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-35 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

function MenuButton({ open, onToggle, icon, label, children, testId, wide }: { open: boolean; onToggle: () => void; icon: ReactNode; label: string; children: ReactNode; testId: string; wide?: boolean }) {
  return (
    <div className="relative" data-design-menu>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn("press flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium [&_svg]:size-4", open ? "bg-accent text-white" : "bg-surface-2 text-fg hover:bg-accent/20")}
        data-testid={testId}
      >
        {icon} {label} <ChevronDown className="!size-3 opacity-60" />
      </button>
      {open ? (
        <div className={cn("menu-pop absolute left-0 top-11 z-30 rounded-xl border border-border bg-surface p-1.5 shadow-2xl shadow-black/50", wide ? "w-80" : "w-52")} role="menu">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function PickThumb({ id, name, onPick }: { id: string; name: string; onPick: (id: string, aspect: number) => void }) {
  const url = useMediaUrl(id, "thumb");
  return (
    <button
      type="button"
      title={name}
      className="aspect-video overflow-hidden rounded-md bg-surface-2 ring-1 ring-white/5 hover:ring-accent"
      onClick={(e) => {
        const img = (e.currentTarget as HTMLElement).querySelector("img");
        const aspect = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 16 / 9;
        onPick(id, aspect);
      }}
      data-pick-image={id}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null}
    </button>
  );
}

function ImagePicker({ images, onPick, onUpload }: { images: EditorImage[]; onPick: (id: string, aspect: number) => void; onUpload: (file: File) => Promise<string | null> }) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2 p-1">
      <button
        type="button"
        className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border py-2 text-[12px] text-muted hover:border-accent hover:text-fg"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
      >
        <Upload className="size-3.5" /> {busy ? t("design.uploading") : t("design.uploadImage")}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="design-image-file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try {
            let aspect = 16 / 9;
            try {
              const bmp = await createImageBitmap(f);
              aspect = bmp.width / bmp.height;
              bmp.close();
            } catch {
              // sin decodificador: proporción por defecto
            }
            const id = await onUpload(f);
            if (id) onPick(id, aspect);
          } finally {
            setBusy(false);
          }
        }}
      />
      {images.length ? (
        <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto">
          {images.map((m) => (
            <PickThumb key={m.id} id={m.id} name={m.name} onPick={onPick} />
          ))}
        </div>
      ) : (
        <p className="px-1 text-[11px] text-muted">{t("design.noImages")}</p>
      )}
    </div>
  );
}
