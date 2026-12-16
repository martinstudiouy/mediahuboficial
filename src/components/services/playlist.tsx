"use client";

import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BookOpen, ChevronDown, ChevronRight, Film, GripVertical, Megaphone, Music, StickyNote, Type, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { mutateRecord } from "@/lib/db/repo";
import { HEADER_COLORS } from "@/lib/songs/colors";
import type { Service, ServiceItem, Song } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { cn, formatDuration, parseDuration } from "@/lib/utils";
import { ServiceDndProvider, useServiceDnd } from "./service-dnd";

export function itemLabel(item: ServiceItem, songs: Map<string, Song>, fallback: string): string {
  switch (item.kind) {
    case "song":
      return songs.get(item.song_id)?.title || fallback;
    case "scripture":
      return item.reference;
    case "title":
      return item.title || fallback;
    case "note":
      return item.text.split("\n")[0] || fallback;
    case "header":
      return item.title || fallback;
    case "media":
    case "deck":
      return item.name || fallback;
  }
}

const ICONS: Record<ServiceItem["kind"], React.ReactNode> = {
  song: <Music />,
  scripture: <BookOpen />,
  title: <Type />,
  note: <StickyNote />,
  header: null,
  media: <Film />,
  deck: <Megaphone />,
};

/** Secciones plegadas, por servicio, guardadas en este equipo (es una preferencia de vista). */
function useCollapsed(serviceId: string): [Set<string>, (id: string) => void] {
  const key = `mediahub-collapsed:${serviceId}`;
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lee la preferencia guardada en este navegador
      setIds(new Set(JSON.parse(localStorage.getItem(key) ?? "[]") as string[]));
    } catch {
      setIds(new Set());
    }
  }, [key]);
  const toggle = useCallback(
    (id: string) =>
      setIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        localStorage.setItem(key, JSON.stringify([...next]));
        return next;
      }),
    [key],
  );
  return [ids, toggle];
}

/** Índices [inicio, fin) de la sección que empieza en `headerIndex`. */
export function sectionRange(items: ServiceItem[], headerIndex: number): [number, number] {
  let end = headerIndex + 1;
  while (end < items.length && items[end].kind !== "header") end++;
  return [headerIndex, end];
}

/** Mueve un ítem o una sección entera (encabezado + sus ítems) al lugar de `overId`. */
export function moveServiceItems(items: ServiceItem[], activeId: string, overId: string): ServiceItem[] {
  const from = items.findIndex((i) => i.id === activeId);
  const to = items.findIndex((i) => i.id === overId);
  if (from < 0 || to < 0 || from === to) return items;
  if (items[from].kind !== "header") return arrayMove(items, from, to);
  const [start, end] = sectionRange(items, from);
  if (to >= start && to < end) return items;
  const group = items.slice(start, end);
  const rest = [...items.slice(0, start), ...items.slice(end)];
  const overIdx = rest.findIndex((i) => i.id === overId);
  let insertAt: number;
  if (to > from) {
    // Bajando: queda después del elemento (o de la sección completa) sobre el que se soltó.
    insertAt = rest[overIdx].kind === "header" ? sectionRange(rest, overIdx)[1] : overIdx + 1;
  } else {
    // Subiendo: queda antes del elemento; si cae dentro de otra sección, antes de su encabezado.
    insertAt = overIdx;
    if (rest[overIdx].kind !== "header") {
      let h = overIdx;
      while (h >= 0 && rest[h].kind !== "header") h--;
      insertAt = h >= 0 ? h : overIdx;
    }
  }
  return [...rest.slice(0, insertAt), ...group, ...rest.slice(insertAt)];
}

function HeaderRow({
  item,
  editable,
  collapsed,
  count,
  total,
  startTime,
  onToggle,
  onRename,
  onColor,
  onRemove,
  dropBefore,
  dropInto,
  entering,
}: {
  item: Extract<ServiceItem, { kind: "header" }>;
  editable: boolean;
  collapsed: boolean;
  count: number;
  total: number;
  startTime: string | null;
  onToggle: () => void;
  onRename: (title: string) => void;
  onColor: (color: string) => void;
  onRemove: () => void;
  dropBefore?: boolean;
  dropInto?: boolean;
  entering?: boolean;
}) {
  const { t } = useI18n();
  const [picking, setPicking] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !editable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, background: `color-mix(in oklab, ${item.color} 22%, transparent)` }}
      className={cn(
        "group relative mx-1.5 mt-2 flex h-8 items-center gap-1.5 rounded-md px-1.5 first:mt-0 transition-shadow",
        isDragging && "z-10 shadow-xl",
        dropInto && "ring-2 ring-accent",
        entering && "item-enter",
      )}
      data-section={item.id}
      data-color={item.color}
      data-drop-into={dropInto ? "true" : undefined}
    >
      {dropBefore ? <span className="drop-line absolute -top-1.5 left-0 right-0" aria-hidden /> : null}
      <button className="text-fg/60 hover:text-fg" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? t("a11y.expandSection") : t("a11y.collapseSection")}>
        {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      </button>
      {editable ? (
        <button className="cursor-grab text-fg/40 hover:text-fg active:cursor-grabbing" aria-label={t("a11y.reorder")} {...attributes} {...listeners}>
          <GripVertical className="size-3.5" />
        </button>
      ) : null}
      <span className="relative flex">
        <button
          className="size-3 shrink-0 rounded-full ring-1 ring-white/20"
          style={{ background: item.color }}
          onClick={editable ? () => setPicking((v) => !v) : undefined}
          aria-label={t("a11y.sectionColor")}
          aria-expanded={editable ? picking : undefined}
          tabIndex={editable ? 0 : -1}
        />
        {picking ? (
          <span
            role="listbox"
            aria-label={t("a11y.pickColor")}
            className="absolute left-0 top-5 z-30 flex gap-1 rounded-full border border-border bg-surface p-1.5 shadow-xl"
            onKeyDown={(e) => e.key === "Escape" && setPicking(false)}
          >
            {HEADER_COLORS.map((c) => (
              <button
                key={c}
                role="option"
                aria-selected={c === item.color}
                aria-label={c}
                className={cn("size-5 rounded-full", c === item.color && "ring-2 ring-fg")}
                style={{ background: c }}
                onClick={() => {
                  onColor(c);
                  setPicking(false);
                }}
              />
            ))}
          </span>
        ) : null}
      </span>
      {editable ? (
        <input
          className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold uppercase tracking-wider text-fg outline-none placeholder:text-fg/40"
          defaultValue={item.title}
          key={item.title}
          aria-label={t("a11y.header")}
          onBlur={(e) => e.target.value !== item.title && onRename(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      ) : (
        <span className="flex-1 truncate text-[12px] font-semibold uppercase tracking-wider">{item.title}</span>
      )}
      <span className="shrink-0 text-[10px] text-fg/60 tabular-nums" title={startTime ? `${startTime} · ${count}` : String(count)}>
        {collapsed ? `${count} · ` : ""}
        {startTime ? `${startTime} · ` : ""}
        {formatDuration(total)}
      </span>
      {editable ? (
        <button className="text-fg/40 opacity-0 hover:text-live group-hover:opacity-100 focus:opacity-100" onClick={onRemove} aria-label={t("a11y.remove")}>
          <X className="size-3.5" />
        </button>
      ) : null}
    </li>
  );
}

function Row({
  item,
  label,
  startTime,
  selected,
  live,
  editable,
  color,
  onSelect,
  onRemove,
  onDuration,
  dropBefore,
  inDropSection,
  entering,
}: {
  item: ServiceItem;
  label: string;
  startTime: string | null;
  selected: boolean;
  live: boolean;
  editable: boolean;
  color: string | null;
  onSelect: () => void;
  onRemove: () => void;
  onDuration: (sec: number) => void;
  dropBefore?: boolean;
  inDropSection?: boolean;
  entering?: boolean;
}) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !editable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, boxShadow: color ? `inset 2px 0 0 ${color}` : undefined }}
      className={cn(
        "group relative mx-1.5 flex h-8 items-center gap-2 rounded-md pl-2.5 pr-2 text-[13px] transition-colors",
        selected ? "bg-accent text-white [&_svg]:!text-white/80" : inDropSection ? "bg-accent/10 text-fg/85" : "text-fg/85 hover:bg-surface-2",
        isDragging && "z-10 bg-surface-2 shadow-xl",
        entering && "item-enter",
      )}
      data-item={item.id}
    >
      {dropBefore ? <span className="drop-line absolute -top-[3px] left-0 right-0" aria-hidden /> : null}
      {editable ? (
        <button className="cursor-grab text-muted/40 hover:text-fg active:cursor-grabbing" aria-label={t("a11y.reorder")} {...attributes} {...listeners}>
          <GripVertical className="size-3.5" />
        </button>
      ) : null}
      <button
        className="flex min-w-0 flex-1 items-center gap-2 text-left [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
      >
        {ICONS[item.kind]}
        <span className="truncate">{label}</span>
        {live ? <span className="ml-1 shrink-0 rounded bg-select px-1 text-[9px] font-bold tracking-wide text-black" aria-label={t("a11y.live")}>{t("a11y.liveBadge")}</span> : null}
      </button>
      {startTime ? <span className="hidden text-[11px] text-muted tabular-nums 2xl:inline">{startTime}</span> : null}
      {editable ? (
        <input
          aria-label={t("a11y.duration")}
          className="w-11 border border-transparent bg-transparent px-1 text-right text-[11px] text-muted tabular-nums hover:border-border focus:border-accent focus:outline-none"
          defaultValue={formatDuration(item.duration_sec)}
          key={item.duration_sec}
          onBlur={(e) => {
            const v = parseDuration(e.target.value);
            if (v !== null && v !== item.duration_sec) onDuration(v);
            else e.target.value = formatDuration(item.duration_sec);
          }}
        />
      ) : (
        <span className="text-[11px] text-muted tabular-nums">{formatDuration(item.duration_sec)}</span>
      )}
      {editable ? (
        <button className="text-muted/50 opacity-0 hover:text-live group-hover:opacity-100 focus:opacity-100" onClick={onRemove} aria-label={t("a11y.remove")}>
          <X className="size-3.5" />
        </button>
      ) : null}
    </li>
  );
}

export function Playlist({
  service,
  songs,
  selectedId,
  liveItemId,
  onSelect,
  editable,
}: {
  service: Service;
  songs: Song[] | undefined;
  selectedId: string | null;
  liveItemId?: string | null;
  onSelect: (item: ServiceItem) => void;
  editable: boolean;
}) {
  const dnd = useServiceDnd();
  const body = <PlaylistBody service={service} songs={songs} selectedId={selectedId} liveItemId={liveItemId} onSelect={onSelect} editable={editable} />;
  if (dnd) return body;
  // Sin biblioteca alrededor (página Servicios): un contexto propio sólo para reordenar.
  return (
    <ServiceDndProvider service={service} onInsert={async () => service.id}>
      {body}
    </ServiceDndProvider>
  );
}

function PlaylistBody({
  service,
  songs,
  selectedId,
  liveItemId,
  onSelect,
  editable,
}: {
  service: Service;
  songs: Song[] | undefined;
  selectedId: string | null;
  liveItemId?: string | null;
  onSelect: (item: ServiceItem) => void;
  editable: boolean;
}) {
  const { t, locale } = useI18n();
  const dnd = useServiceDnd();
  const target = dnd?.dragging ? dnd.target : null;
  const songMap = new Map((songs ?? []).map((s) => [s.id, s]));

  // Siempre sobre la versión guardada: dos cambios seguidos no se pisan.
  const mutate = (change: (items: ServiceItem[]) => ServiceItem[]) => void mutateRecord<Service>("services", service.id, (s) => ({ items: change(s.items) }));

  const [collapsed, toggleCollapsed] = useCollapsed(service.id);

  const start = service.starts_at ? new Date(service.starts_at).getTime() : null;
  const offsets = service.items.reduce<number[]>((acc, item, i) => [...acc, i === 0 ? 0 : acc[i - 1] + service.items[i - 1].duration_sec], []);
  const times = service.items.map((_, i) =>
    start === null ? null : new Date(start + offsets[i] * 1000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
  );
  // Color del encabezado que agrupa a cada ítem.
  const colors = service.items.reduce<Array<string | null>>((acc, item, i) => [...acc, item.kind === "header" ? item.color : i === 0 ? null : acc[i - 1]], []);
  // Encabezado de cada ítem, para plegar secciones.
  const headerOf = service.items.reduce<Array<string | null>>((acc, item, i) => [...acc, item.kind === "header" ? item.id : i === 0 ? null : acc[i - 1]], []);
  const sections = new Map(
    service.items.flatMap((item, i) => {
      if (item.kind !== "header") return [];
      const [, end] = sectionRange(service.items, i);
      const inner = service.items.slice(i + 1, end);
      return [[item.id, { count: inner.length, total: inner.reduce((n, x) => n + x.duration_sec, 0) }] as const];
    }),
  );
  const shown = service.items.filter((item, i) => item.kind === "header" || !headerOf[i] || !collapsed.has(headerOf[i]!));

  if (service.items.length === 0) {
    return <p className="px-3 py-8 text-center text-sm text-muted">{t("services.emptyItems")}</p>;
  }

  const patchItem = (id: string, patch: Partial<ServiceItem>) => mutate((items) => items.map((i) => (i.id === id ? ({ ...i, ...patch } as ServiceItem) : i)));
  const removeItem = (id: string) => mutate((items) => items.filter((i) => i.id !== id));

  return (
    <SortableContext items={shown.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ol className="py-1">
          {shown.map((item) => {
            const index = service.items.indexOf(item);
            return item.kind === "header" ? (
              <HeaderRow
                key={item.id}
                item={item}
                editable={editable}
                collapsed={collapsed.has(item.id)}
                count={sections.get(item.id)?.count ?? 0}
                total={sections.get(item.id)?.total ?? 0}
                startTime={times[index]}
                onToggle={() => toggleCollapsed(item.id)}
                onRename={(title) => patchItem(item.id, { title })}
                onColor={(color) => patchItem(item.id, { color })}
                onRemove={() => removeItem(item.id)}
                dropBefore={target?.index === index}
                dropInto={target?.sectionId === item.id}
                entering={dnd?.justAdded === item.id}
              />
            ) : (
              <Row
                key={item.id}
                item={item}
                label={itemLabel(item, songMap, item.kind === "song" ? t("services.missingSong") : t("common.untitled"))}
                startTime={times[index]}
                selected={item.id === selectedId}
                live={item.id === liveItemId}
                editable={editable}
                color={colors[index]}
                onSelect={() => onSelect(item)}
                onRemove={() => removeItem(item.id)}
                onDuration={(sec) => patchItem(item.id, { duration_sec: sec })}
                dropBefore={target?.index === index}
                inDropSection={!!target?.sectionId && headerOf[index] === target.sectionId}
                entering={dnd?.justAdded === item.id}
              />
            );
          })}
        </ol>
      </SortableContext>
  );
}

export function totalDuration(service: Service): number {
  return service.items.reduce((n, i) => n + i.duration_sec, 0);
}
