"use client";

/**
 * Arrastrar al programa del servicio con dnd-kit: canciones, pasajes, archivos,
 * loops y rotaciones de anuncios se sueltan en un lugar exacto del servicio (con
 * una línea violeta que marca dónde caen y la sección resaltada), con mouse, con
 * el dedo (mantener apretado) o con el menú "Agregar en…" desde el teclado.
 * El mismo contexto reordena los ítems del servicio y mueve medios a carpetas.
 */
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { BookOpen, Film, Megaphone, Music, Plus, Sparkles } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ContextMenu, type MenuEntry } from "@/components/ui/context-menu";
import { useToast } from "@/components/ui/toast";
import { mutateRecord } from "@/lib/db/repo";
import type { Service, ServiceItem } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { moveToFolder } from "@/lib/media/store";
import { payloadToItem, type DragPayload } from "@/lib/library/drag";
import { cn } from "@/lib/utils";
import { moveServiceItems } from "./playlist";

export const SERVICE_END = "service-end";
const FOLDER_PREFIX = "folder:";

/** Dónde caería lo que se arrastra: índice de inserción en `service.items` y sección que lo recibe. */
export interface DropTarget {
  index: number;
  sectionId: string | null;
}

interface LibData {
  kind: "lib";
  payload: DragPayload;
  label: string;
}

interface Ctx {
  service: Service | undefined;
  target: DropTarget | null;
  dragging: boolean;
  justAdded: string | null;
  insert: (payload: DragPayload, index?: number) => Promise<void>;
}

const ServiceDndContext = createContext<Ctx | null>(null);

export function useServiceDnd(): Ctx | null {
  return useContext(ServiceDndContext);
}

const KIND_ICON: Record<DragPayload["type"], ReactNode> = {
  song: <Music />,
  scripture: <BookOpen />,
  file: <Film />,
  loop: <Sparkles />,
  deck: <Megaphone />,
};

function pointerY(e: DragMoveEvent | DragEndEvent): number | null {
  const ev = e.activatorEvent as MouseEvent | TouchEvent | null;
  if (!ev) return null;
  const y = "touches" in ev ? (ev.touches[0] ?? ev.changedTouches[0])?.clientY : (ev as MouseEvent).clientY;
  return y === undefined ? null : y + e.delta.y;
}

/** Calcula el lugar de inserción a partir del ítem bajo el puntero (mitad de arriba = antes, de abajo = después). */
export function computeTarget(items: ServiceItem[], overId: string | null, y: number | null, rect: { top: number; height: number } | null): DropTarget | null {
  if (!overId) return null;
  const headerBefore = (idx: number) => {
    for (let h = idx; h >= 0; h--) if (items[h].kind === "header") return items[h].id;
    return null;
  };
  if (overId === SERVICE_END) return { index: items.length, sectionId: headerBefore(items.length - 1) };
  const idx = items.findIndex((i) => i.id === overId);
  if (idx < 0) return null;
  const after = y !== null && rect ? y > rect.top + rect.height / 2 : false;
  if (items[idx].kind === "header") {
    return after ? { index: idx + 1, sectionId: items[idx].id } : { index: idx, sectionId: headerBefore(idx - 1) };
  }
  return { index: after ? idx + 1 : idx, sectionId: headerBefore(idx) };
}

export function ServiceDndProvider({
  service,
  onInsert,
  children,
}: {
  service: Service | undefined;
  /** Agrega el ítem al servicio (creándolo si hace falta) y devuelve el id del servicio. */
  onInsert: (item: ServiceItem, index?: number) => Promise<string | undefined>;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [active, setActive] = useState<LibData | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const items = useMemo(() => service?.items ?? [], [service]);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const insert = useCallback(
    async (payload: DragPayload, index?: number) => {
      const item = payloadToItem(payload);
      const serviceId = await onInsert(item, index);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      setJustAdded(item.id);
      flashTimer.current = setTimeout(() => setJustAdded(null), 1400);
      toast(t("services.added"), "default", serviceId
        ? {
            label: t("common.undo"),
            onClick: () => void mutateRecord<Service>("services", serviceId, (s) => ({ items: s.items.filter((i) => i.id !== item.id) })),
          }
        : undefined);
    },
    [onInsert, toast, t],
  );

  // Para bibliotecas: primero la fila bajo el puntero, después carpetas y por último el área del servicio
  // (en los huecos entre filas se usa la fila más cercana). Para reordenar: el centro más cercano.
  const collision: CollisionDetection = useCallback((args) => {
    const isLib = (args.active.data.current as LibData | undefined)?.kind === "lib";
    const rows = args.droppableContainers.filter((c) => c.id !== SERVICE_END && !String(c.id).startsWith(FOLDER_PREFIX));
    if (!isLib) return closestCenter({ ...args, droppableContainers: rows });
    const folders = pointerWithin({ ...args, droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith(FOLDER_PREFIX)) });
    if (folders.length) return folders;
    const hit = pointerWithin({ ...args, droppableContainers: rows });
    if (hit.length) return hit;
    const area = pointerWithin({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id === SERVICE_END) });
    if (!area.length) return [];
    if (!rows.length) return area;
    const near = closestCenter({ ...args, droppableContainers: rows });
    return near.length ? near : area;
  }, []);

  const onStart = (e: DragStartEvent) => {
    const data = e.active.data.current as LibData | undefined;
    setActive(data?.kind === "lib" ? data : null);
    setTarget(null);
  };

  const onMove = (e: DragMoveEvent) => {
    if (!active) return;
    const overId = e.over ? String(e.over.id) : null;
    if (!overId || overId.startsWith(FOLDER_PREFIX)) {
      setTarget(null);
      return;
    }
    const next = computeTarget(items, overId, pointerY(e), e.over?.rect ?? null);
    setTarget((prev) => (prev && next && prev.index === next.index && prev.sectionId === next.sectionId ? prev : next));
  };

  const onEnd = (e: DragEndEvent) => {
    const data = e.active.data.current as LibData | undefined;
    const overId = e.over ? String(e.over.id) : null;
    const tgt = target;
    setActive(null);
    setTarget(null);
    if (data?.kind === "lib") {
      if (overId?.startsWith(FOLDER_PREFIX)) {
        const p = data.payload;
        if (p.type === "file" || p.type === "loop" || p.type === "deck") {
          const folderId = overId.slice(FOLDER_PREFIX.length);
          void moveToFolder({ table: p.type === "file" ? "media" : p.type === "loop" ? "loops" : "decks", id: p.id }, folderId === "none" ? null : folderId);
          toast(t("media.moved"));
        }
        return;
      }
      if (!overId) return;
      const final = tgt ?? computeTarget(items, overId, pointerY(e), e.over?.rect ?? null);
      void insert(data.payload, final?.index);
      return;
    }
    // Reordenar ítems del propio servicio.
    if (!service || !overId || overId === SERVICE_END || e.active.id === overId) return;
    const a = String(e.active.id);
    void mutateRecord<Service>("services", service.id, (s) => ({ items: moveServiceItems(s.items, a, overId) }));
  };

  const value = useMemo<Ctx>(() => ({ service, target, dragging: !!active, justAdded, insert }), [service, target, active, justAdded, insert]);

  return (
    <ServiceDndContext.Provider value={value}>
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onStart}
        onDragMove={onMove}
        onDragEnd={onEnd}
        onDragCancel={() => {
          setActive(null);
          setTarget(null);
        }}
        accessibility={{ screenReaderInstructions: { draggable: t("dnd.instructions") } }}
      >
        {children}
        <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
          {active ? (
            <div className="drag-ghost pointer-events-none flex max-w-64 items-center gap-2 rounded-full border border-accent/60 bg-surface-2/95 px-3 py-1.5 text-[13px] font-medium text-fg shadow-2xl shadow-black/60 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-sand">
              {KIND_ICON[active.payload.type]}
              <span className="truncate">{active.label}</span>
              <Plus className="!text-accent" />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </ServiceDndContext.Provider>
  );
}

/**
 * Elemento de biblioteca que se puede arrastrar al servicio. Sólo escucha mouse y
 * dedo (no teclado: Enter conserva su acción); la alternativa con teclado es "Agregar en…".
 */
export function useLibraryDrag(id: string, payload: DragPayload, label: string, disabled = false) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `lib:${id}`, data: { kind: "lib", payload, label } satisfies LibData, disabled });
  type H = (e: React.SyntheticEvent) => void;
  const pointer: { onMouseDown?: H; onTouchStart?: H } = listeners
    ? { onMouseDown: listeners.onMouseDown as H, onTouchStart: listeners.onTouchStart as H }
    : {};
  return { setNodeRef, listeners: pointer, isDragging };
}

/** Área del servicio que recibe lo que se suelta (incluso vacía). */
export function ServiceDropArea({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const { setNodeRef } = useDroppable({ id: SERVICE_END });
  const ctx = useServiceDnd();
  return (
    <div ref={setNodeRef} className={cn(className, ctx?.dragging && "drop-armed", ctx?.dragging && ctx.target && "drop-target")} {...rest}>
      {children}
      {ctx?.dragging && ctx.target && ctx.target.index >= (ctx.service?.items.length ?? 0) && (ctx.service?.items.length ?? 0) > 0 ? (
        <div className="drop-line mx-2" aria-hidden />
      ) : null}
    </div>
  );
}

/** Carpeta de medios que recibe archivos, loops o rotaciones arrastrados. */
export function useFolderDrop(folderId: string | null, disabled = false) {
  return useDroppable({ id: `${FOLDER_PREFIX}${folderId ?? "none"}`, disabled });
}

/** Botón "+" con menú "Agregar en…": al principio o al final del servicio o de cada sección (accesible con teclado). */
export function AddToServiceButton({ payload, className, label }: { payload: () => DragPayload; className?: string; label?: string }) {
  const { t } = useI18n();
  const ctx = useServiceDnd();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const close = useCallback(() => setMenu(null), []);
  if (!ctx) return null;
  const items = ctx.service?.items ?? [];
  const entries: MenuEntry[] = [
    { label: t("dnd.atEnd"), onSelect: () => void ctx.insert(payload()) },
    { label: t("dnd.atStart"), onSelect: () => void ctx.insert(payload(), 0) },
  ];
  const headers = items.map((it, i) => [it, i] as const).filter(([it]) => it.kind === "header");
  if (headers.length) entries.push("separator");
  for (const [h, i] of headers) {
    if (h.kind !== "header") continue;
    let end = i + 1;
    while (end < items.length && items[end].kind !== "header") end++;
    const name = h.title || t("common.untitled");
    entries.push({ label: t("dnd.sectionStart", { name }), onSelect: () => void ctx.insert(payload(), i + 1) });
    entries.push({ label: t("dnd.sectionEnd", { name }), onSelect: () => void ctx.insert(payload(), end) });
  }
  return (
    <>
      <button
        type="button"
        className={cn("press flex size-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent hover:text-white [&_svg]:size-4", className)}
        aria-label={label ?? t("songs.addToService")}
        title={label ?? t("songs.addToService")}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          setMenu({ x: r.left, y: r.bottom + 4 });
        }}
      >
        <Plus />
      </button>
      {menu ? <ContextMenu x={menu.x} y={menu.y} entries={entries} onClose={close} /> : null}
    </>
  );
}
