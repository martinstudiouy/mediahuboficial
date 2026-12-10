"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BookOpen, GripVertical, Music, StickyNote, Type, X } from "lucide-react";
import { patchRecord } from "@/lib/db/repo";
import { HEADER_COLORS } from "@/lib/songs/colors";
import type { Service, ServiceItem, Song } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { cn, formatDuration, parseDuration } from "@/lib/utils";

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
  }
}

const ICONS: Record<ServiceItem["kind"], React.ReactNode> = {
  song: <Music />,
  scripture: <BookOpen />,
  title: <Type />,
  note: <StickyNote />,
  header: null,
};

function HeaderRow({
  item,
  editable,
  onRename,
  onColor,
  onRemove,
}: {
  item: Extract<ServiceItem, { kind: "header" }>;
  editable: boolean;
  onRename: (title: string) => void;
  onColor: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !editable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, background: `color-mix(in oklab, ${item.color} 22%, transparent)` }}
      className={cn("group mx-1.5 mt-2 flex h-7 items-center gap-1.5 rounded-md px-2 first:mt-0", isDragging && "z-10 shadow-xl")}
    >
      {editable ? (
        <button className="cursor-grab text-fg/40 hover:text-fg active:cursor-grabbing" aria-label="Reordenar" {...attributes} {...listeners}>
          <GripVertical className="size-3.5" />
        </button>
      ) : null}
      <button
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: item.color }}
        onClick={editable ? onColor : undefined}
        aria-label="Color"
        tabIndex={editable ? 0 : -1}
      />
      {editable ? (
        <input
          className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold uppercase tracking-wider text-fg outline-none placeholder:text-fg/40"
          defaultValue={item.title}
          key={item.title}
          aria-label="Encabezado"
          onBlur={(e) => e.target.value !== item.title && onRename(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      ) : (
        <span className="flex-1 truncate text-[12px] font-semibold uppercase tracking-wider">{item.title}</span>
      )}
      {editable ? (
        <button className="text-fg/40 opacity-0 hover:text-live group-hover:opacity-100 focus:opacity-100" onClick={onRemove} aria-label="Quitar">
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
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !editable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, boxShadow: color ? `inset 2px 0 0 ${color}` : undefined }}
      className={cn(
        "group mx-1.5 flex h-8 items-center gap-2 rounded-md pl-2.5 pr-2 text-[13px] transition-colors",
        selected ? "bg-accent text-white [&_svg]:!text-white/80" : "text-fg/85 hover:bg-surface-2",
        isDragging && "z-10 bg-surface-2 shadow-xl",
      )}
    >
      {editable ? (
        <button className="cursor-grab text-muted/40 hover:text-fg active:cursor-grabbing" aria-label="Reordenar" {...attributes} {...listeners}>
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
        {live ? <span className="ml-1 shrink-0 rounded bg-select px-1 text-[9px] font-bold tracking-wide text-black" aria-label="En vivo">AIRE</span> : null}
      </button>
      {startTime ? <span className="hidden text-[11px] text-muted tabular-nums 2xl:inline">{startTime}</span> : null}
      {editable ? (
        <input
          aria-label="Duración"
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
        <button className="text-muted/50 opacity-0 hover:text-live group-hover:opacity-100 focus:opacity-100" onClick={onRemove} aria-label="Quitar">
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
  const { t, locale } = useI18n();
  const songMap = new Map((songs ?? []).map((s) => [s.id, s]));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const update = (items: ServiceItem[]) => void patchRecord<Service>("services", service.id, { items });

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = service.items.findIndex((i) => i.id === e.active.id);
    const to = service.items.findIndex((i) => i.id === e.over!.id);
    update(arrayMove(service.items, from, to));
  };

  const start = service.starts_at ? new Date(service.starts_at).getTime() : null;
  const offsets = service.items.reduce<number[]>((acc, item, i) => [...acc, i === 0 ? 0 : acc[i - 1] + service.items[i - 1].duration_sec], []);
  const times = service.items.map((_, i) =>
    start === null ? null : new Date(start + offsets[i] * 1000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
  );
  // Color del encabezado que agrupa a cada ítem.
  const colors = service.items.reduce<Array<string | null>>((acc, item, i) => [...acc, item.kind === "header" ? item.color : i === 0 ? null : acc[i - 1]], []);

  if (service.items.length === 0) {
    return <p className="px-3 py-8 text-center text-sm text-muted">{t("services.emptyItems")}</p>;
  }

  const patchItem = (id: string, patch: Partial<ServiceItem>) =>
    update(service.items.map((i) => (i.id === id ? ({ ...i, ...patch } as ServiceItem) : i)));

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={service.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ol className="py-1">
          {service.items.map((item, index) =>
            item.kind === "header" ? (
              <HeaderRow
                key={item.id}
                item={item}
                editable={editable}
                onRename={(title) => patchItem(item.id, { title })}
                onColor={() => patchItem(item.id, { color: HEADER_COLORS[(HEADER_COLORS.indexOf(item.color) + 1) % HEADER_COLORS.length] })}
                onRemove={() => update(service.items.filter((i) => i.id !== item.id))}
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
                onRemove={() => update(service.items.filter((i) => i.id !== item.id))}
                onDuration={(sec) => patchItem(item.id, { duration_sec: sec })}
              />
            ),
          )}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

export function totalDuration(service: Service): number {
  return service.items.reduce((n, i) => n + i.duration_sec, 0);
}
