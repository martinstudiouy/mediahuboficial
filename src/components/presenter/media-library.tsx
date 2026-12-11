"use client";

import {
  Ban,
  Clock,
  Film,
  Folder,
  FolderInput,
  FolderPlus,
  Image as ImageIcon,
  Inbox,
  LayoutGrid,
  List,
  Megaphone,
  MoreHorizontal,
  Palette,
  Pencil,
  Play,
  Plus,
  Presentation,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wallpaper,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { Button } from "@/components/ui/button";
import { ContextMenu, type MenuEntry } from "@/components/ui/context-menu";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { AnnouncementDeck, FolderRecord, LoopRecord, ServiceItem } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { payloadToItem, type DragPayload } from "@/lib/library/drag";
import { useFolderDrop, useLibraryDrag } from "@/components/services/service-dnd";
import { useLive } from "@/lib/live/live-provider";
import type { Slide } from "@/lib/live/types";
import {
  addMediaFile,
  createFolder,
  deckToSlides,
  deleteFolder,
  moveToFolder,
  seedFolders,
  seedLoops,
  updateFolder,
  useDecks,
  useFolders,
  useLoops,
  useMediaList,
  type VisualMedia,
  useMediaUrl,
  type LibraryItemRef,
} from "@/lib/media/store";
import { HEADER_COLORS } from "@/lib/songs/colors";
import { cn, normalize } from "@/lib/utils";

type View = "all" | "recent" | "none" | string;
type TypeFilter = "all" | "image" | "video" | "loop" | "deck";

type Entry =
  | { kind: "image" | "video"; table: "media"; id: string; name: string; folder_id: string | null; date: string; record: VisualMedia }
  | { kind: "loop"; table: "loops"; id: string; name: string; folder_id: string | null; date: string; record: LoopRecord }
  | { kind: "deck"; table: "decks"; id: string; name: string; folder_id: string | null; date: string; record: AnnouncementDeck };

const RECENT_DAYS = 30;
const VIEW_KEY = "mediahub-library-view";

function toPayload(e: Entry): DragPayload {
  if (e.table === "media") return { type: "file", id: e.id, name: e.name };
  if (e.table === "loops") return { type: "loop", id: e.id, name: e.name };
  return { type: "deck", id: e.id, name: e.name };
}

function MediaThumb({ id }: { id: string }) {
  const url = useMediaUrl(id, "thumb");
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="h-full w-full object-cover" draggable={false} /> : null;
}

function EntryThumb({ entry, playing }: { entry: Entry; playing: boolean }) {
  if (entry.kind === "loop") return <LoopCanvas config={entry.record.config} still={!playing} maxWidth={240} />;
  if (entry.kind === "deck") {
    const first = entry.record.slides[0];
    return (
      <div className="flex h-full flex-col items-center justify-center gap-0.5 bg-[#071a1f] p-1.5 text-center">
        <span className="font-display line-clamp-2 text-[11px] leading-tight text-white">{first?.title || entry.name}</span>
        {first?.body ? <span className="line-clamp-1 text-[8px] text-white/60">{first.body}</span> : null}
      </div>
    );
  }
  return <MediaThumb id={entry.id} />;
}

const KIND_ICON = {
  image: <ImageIcon />,
  video: <Film />,
  loop: <Sparkles />,
  deck: <Megaphone />,
} as const;

/** Medios de la biblioteca: fondos, loops, fotos, videos y anuncios, organizados en carpetas. */
export function MediaLibrary({ workspaceId, canEdit, onAdd }: { workspaceId: string; canEdit: boolean; onAdd: (item: ServiceItem) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const live = useLive();
  const folders = useFolders(workspaceId);
  const media = useMediaList(workspaceId);
  const loops = useLoops(workspaceId);
  const decks = useDecks(workspaceId);
  const fileRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [layout, setLayout] = useState<"grid" | "list">(() =>
    typeof window !== "undefined" && localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid",
  );
  const [menu, setMenu] = useState<{ x: number; y: number; entries: MenuEntry[] } | null>(null);
  const [naming, setNaming] = useState<{ mode: "new" | "rename"; parentId: string | null; folderId?: string; value: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    void seedFolders(workspaceId, {
      backgrounds: t("media.folder.backgrounds"),
      announcements: t("media.folder.announcements"),
      videos: t("media.folder.videos"),
      events: t("media.folder.events"),
    });
    void seedLoops(workspaceId);
  }, [workspaceId, t]);

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, layout);
  }, [layout]);

  const byId = useMemo(() => new Map((folders ?? []).map((f) => [f.id, f])), [folders]);
  const top = useMemo(() => (folders ?? []).filter((f) => !f.parent_id || !byId.has(f.parent_id)), [folders, byId]);
  const current = view !== "all" && view !== "recent" && view !== "none" ? byId.get(view) : undefined;
  // Si la carpeta elegida se borró (en este u otro equipo), vuelve a "Todo".
  const activeView: View = view !== "all" && view !== "recent" && view !== "none" && !current ? "all" : view;
  const topOfCurrent = current ? (current.parent_id && byId.has(current.parent_id) ? byId.get(current.parent_id)! : current) : undefined;
  const children = topOfCurrent ? (folders ?? []).filter((f) => f.parent_id === topOfCurrent.id) : [];

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [
      ...(media ?? []).map((m) => ({ kind: m.type, table: "media" as const, id: m.id, name: m.name, folder_id: m.folder_id ?? null, date: m.updated_at ?? m.created_at, record: m })),
      ...(loops ?? []).map((l) => ({ kind: "loop" as const, table: "loops" as const, id: l.id, name: l.name, folder_id: l.folder_id ?? null, date: l.updated_at, record: l })),
      ...(decks ?? []).map((d) => ({ kind: "deck" as const, table: "decks" as const, id: d.id, name: d.name, folder_id: d.folder_id ?? null, date: d.updated_at, record: d })),
    ];
    return list;
  }, [media, loops, decks]);

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    let list = entries.filter((e) => (type === "all" ? true : e.kind === type) && (!q || normalize(e.name).includes(q)));
    if (activeView === "none") list = list.filter((e) => !e.folder_id || !byId.has(e.folder_id));
    else if (activeView === "recent") {
      const since = openedAt - RECENT_DAYS * 86_400_000;
      list = list.filter((e) => Date.parse(e.date) > since && !e.date.startsWith("2000-")).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
      return list;
    } else if (current) {
      // Una carpeta principal muestra también lo de sus subcarpetas.
      const ids = new Set([current.id, ...(folders ?? []).filter((f) => f.parent_id === current.id).map((f) => f.id)]);
      list = list.filter((e) => e.folder_id && ids.has(e.folder_id));
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [entries, query, type, activeView, current, folders, byId, openedAt]);

  const bg = live.state.background;
  const rotation = live.state.rotation;

  const goLiveEntry = useCallback(
    (e: Entry) => {
      if (e.table === "decks") {
        if (rotation?.deckId === e.id) live.stopRotation();
        else live.startRotation({ id: e.id, name: e.name, intervalSec: e.record.interval_sec }, deckToSlides(e.record));
        return;
      }
      if (e.table === "loops") {
        live.setBackground(bg?.id === e.id ? null : { kind: "loop", id: e.id, name: e.name, loop: e.record.config });
        return;
      }
      const slide: Slide = {
        id: `media:${e.id}`,
        kind: "announcement",
        lines: [],
        label: e.name,
        group: "announcement",
        layout: "image",
        background: { kind: "media", id: e.id, name: e.name, mediaType: e.record.type },
      };
      live.goLive(slide, { itemId: null, index: 0 });
    },
    [live, bg, rotation],
  );

  const setAsBackground = (e: Entry) => {
    if (e.table === "loops") live.setBackground({ kind: "loop", id: e.id, name: e.name, loop: e.record.config });
    else if (e.table === "media") live.setBackground({ kind: "media", id: e.id, name: e.name, mediaType: e.record.type });
  };

  const folderTargets = (ref: LibraryItemRef): MenuEntry[] => [
    { label: t("media.noFolder"), icon: <Inbox />, onSelect: () => void moveToFolder(ref, null) },
    "separator",
    ...top.flatMap((f) => [
      { label: f.name, icon: <Folder style={{ color: f.color }} />, onSelect: () => void moveToFolder(ref, f.id) },
      ...(folders ?? [])
        .filter((c) => c.parent_id === f.id)
        .map((c) => ({ label: `  ${c.name}`, icon: <Folder style={{ color: c.color }} />, onSelect: () => void moveToFolder(ref, c.id) })),
    ]),
  ];

  const openEntryMenu = (ev: MouseEvent, e: Entry) => {
    ev.preventDefault();
    const ref: LibraryItemRef = { table: e.table, id: e.id };
    const entriesMenu: MenuEntry[] = [
      {
        label: e.table === "decks" ? (rotation?.deckId === e.id ? t("ann.stop") : t("ann.play")) : t("media.goLive"),
        icon: e.table === "decks" ? <Play /> : <Presentation />,
        hint: t("media.doubleClick"),
        onSelect: () => goLiveEntry(e),
      },
    ];
    if (e.table !== "decks") entriesMenu.push({ label: t("media.useAsBackground"), icon: <Wallpaper />, onSelect: () => setAsBackground(e) });
    if (canEdit) {
      entriesMenu.push({ label: t("songs.addToService"), icon: <Plus />, onSelect: () => onAdd(payloadToItem(toPayload(e))) });
      entriesMenu.push({ label: t("media.moveTo"), icon: <FolderInput />, submenu: folderTargets(ref) });
      entriesMenu.push("separator");
      entriesMenu.push({
        label: t("common.edit"),
        icon: <Pencil />,
        onSelect: () => {
          window.location.href = e.table === "decks" ? "/app/anuncios" : "/app/medios";
        },
      });
    }
    setMenu({ x: ev.clientX, y: ev.clientY, entries: entriesMenu });
  };

  const openFolderMenu = (ev: MouseEvent, f: FolderRecord) => {
    ev.preventDefault();
    if (!canEdit) return;
    const next = HEADER_COLORS[(HEADER_COLORS.indexOf(f.color) + 1) % HEADER_COLORS.length];
    const items: MenuEntry[] = [
      { label: t("media.renameFolder"), icon: <Pencil />, onSelect: () => setNaming({ mode: "rename", parentId: f.parent_id, folderId: f.id, value: f.name }) },
      { label: t("media.folderColor"), icon: <Palette style={{ color: next }} />, onSelect: () => void updateFolder(f.id, { color: next }) },
    ];
    if (!f.parent_id) items.push({ label: t("media.newSubfolder"), icon: <FolderPlus />, onSelect: () => setNaming({ mode: "new", parentId: f.id, value: "" }) });
    items.push("separator", {
      label: t("media.deleteFolder"),
      icon: <Trash2 />,
      danger: true,
      onSelect: () => {
        void deleteFolder(f.id);
        if (view === f.id) setView("all");
        toast(t("media.folderDeleted"));
      },
    });
    setMenu({ x: ev.clientX, y: ev.clientY, entries: items });
  };

  const submitName = async () => {
    if (!naming) return;
    const value = naming.value.trim();
    if (value) {
      if (naming.mode === "rename" && naming.folderId) await updateFolder(naming.folderId, { name: value });
      else {
        const f = await createFolder(workspaceId, value, naming.parentId, HEADER_COLORS[(folders ?? []).length % HEADER_COLORS.length]);
        setView(f.id);
      }
    }
    setNaming(null);
  };

  // Soltar en una carpeta: lo resuelve el contexto de arrastre (ServiceDndProvider).
  const dropProps = (folderId: string | null) => (canEdit ? { drop: folderId } : {});

  const upload = async (files: FileList | null) => {
    if (!files) return;
    const folderId = current?.id ?? null;
    for (const file of Array.from(files)) {
      try {
        await addMediaFile(workspaceId, file, folderId);
        toast(t("media.uploaded"));
      } catch (error) {
        const code = (error as Error).message;
        toast(code === "TOO_BIG" ? t("media.tooBig") : code === "UNSUPPORTED" ? t("media.unsupported") : String(code), "error");
      }
    }
  };

  const chip = (key: string, label: string, icon: React.ReactNode, active: boolean, onClick: () => void, extra?: { drop?: string | null } & React.ButtonHTMLAttributes<HTMLButtonElement> & { onContextMenu?: unknown }, iconOnly = false) => {
    const { drop, ...rest } = extra ?? {};
    return (
    <FolderChip
      key={key}
      drop={drop}
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-6 shrink-0 items-center gap-1 rounded-md text-[12px] [&_svg]:size-3.5",
        iconOnly ? "w-6 justify-center" : "px-2",
        active ? "bg-surface-2 text-fg ring-1 ring-border" : "text-muted hover:text-fg",
      )}
      {...rest}
    >
      {icon}
      {iconOnly ? null : <span className="max-w-28 truncate">{label}</span>}
    </FolderChip>
    );
  };

  const nameInput = (
    <input
      autoFocus
      className="h-6 w-28 shrink-0 rounded-md border border-accent bg-bg px-1.5 text-[12px] outline-none"
      placeholder={t("media.folderName")}
      value={naming?.value ?? ""}
      onChange={(e) => setNaming((n) => (n ? { ...n, value: e.target.value } : n))}
      onBlur={() => void submitName()}
      onKeyDown={(e) => {
        if (e.key === "Enter") void submitName();
        if (e.key === "Escape") setNaming(null);
      }}
      aria-label={t("media.folderName")}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col" data-tour="library-media">
      {/* Carpetas */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border px-2 py-1.5" role="toolbar" aria-label={t("media.folders")}>
        {chip("all", t("media.all"), <LayoutGrid />, activeView === "all", () => setView("all"), undefined, true)}
        {chip("recent", t("media.recent"), <Clock />, activeView === "recent", () => setView("recent"), undefined, true)}
        {chip("none", t("media.noFolder"), <Inbox />, activeView === "none", () => setView("none"), dropProps(null), true)}
        <span className="mx-0.5 h-4 w-px shrink-0 bg-border" />
        {top.map((f) =>
          naming?.mode === "rename" && naming.folderId === f.id
            ? <span key={f.id}>{nameInput}</span>
            : chip(
                f.id,
                f.name,
                <Folder style={{ color: f.color }} />,
                topOfCurrent?.id === f.id,
                () => setView(f.id),
                { ...dropProps(f.id), onContextMenu: (ev: MouseEvent) => openFolderMenu(ev, f), title: canEdit ? `${f.name} · ${t("media.folderHint")}` : f.name },
              ),
        )}
        {canEdit ? (
          naming?.mode === "new" && !naming.parentId ? (
            nameInput
          ) : (
            <button className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted hover:text-fg" onClick={() => setNaming({ mode: "new", parentId: null, value: "" })} title={t("media.newFolder")} aria-label={t("media.newFolder")}>
              <FolderPlus className="size-3.5" />
            </button>
          )
        ) : null}
      </div>
      {topOfCurrent ? (
        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-bg/40 px-2 py-1">
          {chip(`sub:${topOfCurrent.id}`, t("media.allIn", { name: topOfCurrent.name }), <Folder style={{ color: topOfCurrent.color }} />, current?.id === topOfCurrent.id, () => setView(topOfCurrent.id))}
          {children.map((c) =>
            naming?.mode === "rename" && naming.folderId === c.id
              ? <span key={c.id}>{nameInput}</span>
              : chip(c.id, c.name, <Folder style={{ color: c.color }} />, current?.id === c.id, () => setView(c.id), {
                  ...dropProps(c.id),
                  onContextMenu: (ev: MouseEvent) => openFolderMenu(ev, c),
                }),
          )}
          {canEdit ? (
            naming?.mode === "new" && naming.parentId === topOfCurrent.id ? (
              nameInput
            ) : (
              <button className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted hover:text-fg" onClick={() => setNaming({ mode: "new", parentId: topOfCurrent.id, value: "" })} title={t("media.newSubfolder")} aria-label={t("media.newSubfolder")}>
                <Plus className="size-3.5" />
              </button>
            )
          ) : null}
        </div>
      ) : null}

      {/* Búsqueda, tipo y vista */}
      <div className="flex shrink-0 items-center gap-1 p-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} className="h-8 pl-8 text-[13px]" aria-label={t("common.search")} />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value as TypeFilter)} className="h-8 w-[92px] px-1.5 text-[12px]" aria-label={t("media.type")}>
          {(["all", "image", "video", "loop", "deck"] as const).map((k) => (
            <option key={k} value={k}>
              {t(`media.type.${k}` as MessageKey)}
            </option>
          ))}
        </Select>
        <Button size="icon-sm" variant="ghost" onClick={() => setLayout((l) => (l === "grid" ? "list" : "grid"))} title={t(layout === "grid" ? "media.listView" : "media.gridView")} aria-label={t(layout === "grid" ? "media.listView" : "media.gridView")}>
          {layout === "grid" ? <List /> : <LayoutGrid />}
        </Button>
        {canEdit ? (
          <>
            <Button size="icon-sm" variant="ghost" onClick={() => fileRef.current?.click()} title={t("media.upload")} aria-label={t("media.upload")}>
              <Upload />
            </Button>
            <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => void upload(e.target.files).then(() => (e.target.value = ""))} />
          </>
        ) : null}
      </div>

      {/* Elementos */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {bg ? (
          <button onClick={() => live.setBackground(null)} className="mb-2 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2 py-1 text-[12px] text-muted hover:text-fg">
            <Ban className="size-3.5" />
            <span className="truncate">{t("media.clearBackground", { name: bg.name })}</span>
          </button>
        ) : null}
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-3 py-6 text-center text-[13px] text-muted">
            <Folder className="size-6 opacity-60" />
            <p>{query || type !== "all" ? t("media.noMatches") : current ? t("media.emptyFolder") : t("media.emptyLibrary")}</p>
            {canEdit && !query ? (
              <div className="flex flex-wrap justify-center gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                  <Upload /> {t("media.upload")}
                </Button>
                <Link href="/app/medios" className="btn btn-ghost inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] [&_svg]:size-3.5">
                  <Sparkles /> {t("media.createLoop")}
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className={cn(layout === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2" : "space-y-0.5")}>
            {visible.map((e) => {
              const playing = e.table === "decks" ? rotation?.deckId === e.id : bg?.id === e.id || live.state.slide?.id === `media:${e.id}`;
              const sel = selected === e.id;
              const common = {
                onClick: () => setSelected(e.id),
                onDoubleClick: () => goLiveEntry(e),
                onContextMenu: (ev: MouseEvent) => openEntryMenu(ev, e),
                onKeyDown: (ev: React.KeyboardEvent) => {
                  if (ev.key === "Enter") goLiveEntry(e);
                },
                title: `${e.name} · ${t("media.doubleClickHint")}`,
                "aria-pressed": playing,
              };
              return layout === "grid" ? (
                <DragLi key={`${e.table}:${e.id}`} id={`${e.table}:${e.id}`} payload={toPayload(e)} label={e.name} className="group relative">
                  <button {...common} className="block w-full text-left">
                    <div
                      className={cn(
                        "relative aspect-video overflow-hidden rounded-md bg-black",
                        playing ? "outline outline-2 outline-select" : sel ? "outline outline-2 outline-accent" : "outline outline-1 outline-white/5 group-hover:outline-muted",
                      )}
                    >
                      <EntryThumb entry={e} playing={playing && e.kind === "loop"} />
                      <span className="absolute left-1 top-1 text-white/80 [&_svg]:size-3">{KIND_ICON[e.kind]}</span>
                      {e.table === "decks" && playing ? (
                        <span className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-select px-1 text-[9px] font-bold text-black">
                          <Square className="size-2 fill-current" /> {t("ann.playing")}
                        </span>
                      ) : null}
                    </div>
                    <p className={cn("mt-0.5 truncate text-[11px]", playing || sel ? "text-fg" : "text-muted")}>{e.name}</p>
                  </button>
                  <button
                    className="absolute right-1 top-1 rounded bg-black/60 p-0.5 text-white/80 opacity-0 hover:text-white focus:opacity-100 group-hover:opacity-100"
                    onClick={(ev) => openEntryMenu(ev, e)}
                    aria-label={t("common.more")}
                  >
                    <MoreHorizontal className="size-3.5" />
                  </button>
                </DragLi>
              ) : (
                <DragLi key={`${e.table}:${e.id}`} id={`${e.table}:${e.id}`} payload={toPayload(e)} label={e.name} className="group flex items-center">
                  <button
                    {...common}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted",
                      sel ? "bg-surface-2" : "hover:bg-surface-2",
                    )}
                  >
                    <span className="relative h-6 w-10 shrink-0 overflow-hidden rounded bg-black">
                      <EntryThumb entry={e} playing={false} />
                    </span>
                    {KIND_ICON[e.kind]}
                    <span className={cn("truncate", playing && "text-select")}>{e.name}</span>
                  </button>
                  <button className="p-1 text-muted opacity-0 hover:text-fg focus:opacity-100 group-hover:opacity-100" onClick={(ev) => openEntryMenu(ev, e)} aria-label={t("common.more")}>
                    <MoreHorizontal className="size-3.5" />
                  </button>
                </DragLi>
              );
            })}
          </ul>
        )}
      </div>
      {menu ? <ContextMenu x={menu.x} y={menu.y} entries={menu.entries} onClose={() => setMenu(null)} /> : null}
    </div>
  );
}

/** Medio que se arrastra al servicio o a una carpeta. */
function DragLi({ id, payload, label, className, children }: { id: string; payload: DragPayload; label: string; className?: string; children: React.ReactNode }) {
  const { setNodeRef: dragRef, listeners: dragListeners, isDragging } = useLibraryDrag(`media:${id}`, payload, label);
  return (
    <li ref={dragRef} {...dragListeners} className={cn(className, "touch-manipulation", isDragging && "opacity-40")}>
      {children}
    </li>
  );
}

/** Chip de carpeta; con `drop` definido recibe medios arrastrados. */
function FolderChip({ drop, className, children, ...props }: { drop?: string | null } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { setNodeRef, isOver } = useFolderDrop(drop ?? null, drop === undefined);
  return (
    <button ref={setNodeRef} className={cn(className, isOver && "drop-target")} {...props}>
      {children}
    </button>
  );
}
