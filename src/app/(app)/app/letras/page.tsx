"use client";

import { LimitCrown } from "@/components/app-shell/plan-crown";
import { FileUp, Globe, ListMusic, Music, Plus, Search, CloudOff } from "lucide-react";
import { LyricsFinder, type FoundLyrics } from "@/components/songs/lyrics-finder";
import { SONG_REPLACED, type SongReplaced } from "@/lib/assistant/events";
import { useBrandKit } from "@/lib/brand/store";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { ImportDialog } from "@/components/songs/import-dialog";
import { SongEditor } from "@/components/songs/song-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Panel } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { usePrefs, useSongs } from "@/lib/db/hooks";
import { insertRecord, newSong, softDelete } from "@/lib/db/repo";
import { useI18n } from "@/lib/i18n";
import { canAdd, PLANS } from "@/lib/plans";
import { cn, normalize } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";
import { Playlist } from "@/components/services/playlist";
import { AddToServiceButton, ServiceDndProvider, ServiceDropArea, useLibraryDrag } from "@/components/services/service-dnd";
import { useCurrentService } from "@/lib/services/current";
import type { DragPayload } from "@/lib/library/drag";
import type { ServiceItem, Song } from "@/lib/db/types";

const SERVICE_PANEL_KEY = "mediahub-letras-service";

/** Canción de la lista: se abre con un clic y se arrastra al servicio. */
function SongListItem({ song, selected, canEdit, onOpen }: { song: Song; selected: boolean; canEdit: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  const title = song.title || t("common.untitled");
  const payload: DragPayload = { type: "song", id: song.id, arrangement_id: song.arrangements[0]?.id ?? null };
  const { setNodeRef, listeners, isDragging } = useLibraryDrag(`letras:${song.id}`, payload, title, !canEdit);
  return (
    <li ref={setNodeRef} {...listeners} className={cn("group relative touch-manipulation", isDragging && "opacity-40")} title={canEdit ? t("dnd.songHint") : undefined}>
      <button
        onClick={onOpen}
        className={cn("flex w-full items-center gap-2 rounded-md px-3 py-2 pr-10 text-left", selected ? "bg-accent/10 text-fg" : "hover:bg-surface-2")}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{title}</p>
          <p className="truncate text-xs text-muted">{[song.author, song.key, song.bpm ? `${song.bpm} BPM` : ""].filter(Boolean).join(" · ")}</p>
        </div>
        {song._syncError ? <CloudOff className="size-3.5 shrink-0 text-warn" aria-label={t("songs.syncLimit")} /> : null}
      </button>
      {canEdit ? <AddToServiceButton payload={() => payload} className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus:opacity-100" /> : null}
    </li>
  );
}

function SongsInner() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { current, canEdit, plan } = useWorkspace();
  const wsId = current!.id;
  const songs = useSongs(wsId);
  const [prefs] = usePrefs(wsId);
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [found, setFound] = useState<{ key: number; data: FoundLyrics } | null>(null);
  const brand = useBrandKit(wsId);
  const [limitHit, setLimitHit] = useState(false);
  const selectedId = params.get("id");
  const { service, addItem } = useCurrentService(wsId);
  const [showService, setShowService] = useState(() => typeof window !== "undefined" && localStorage.getItem(SERVICE_PANEL_KEY) === "1");
  const toggleService = () =>
    setShowService((v) => {
      localStorage.setItem(SERVICE_PANEL_KEY, v ? "0" : "1");
      return !v;
    });
  const onInsert = async (item: ServiceItem, index?: number) => (await addItem(item, t("services.defaultTitle"), index)).id;

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return songs ?? [];
    return (songs ?? []).filter((s) =>
      normalize(`${s.title} ${s.author} ${s.tags.join(" ")} ${s.sections.map((x) => x.text).join(" ")}`).includes(q),
    );
  }, [songs, query]);

  const selected = songs?.find((s) => s.id === selectedId) ?? null;
  const select = (id: string | null) => router.replace(id ? `/app/letras?id=${id}` : "/app/letras", { scroll: false });

  const create = async () => {
    if (!canAdd(plan, "songs", songs?.length ?? 0)) {
      setLimitHit(true);
      return;
    }
    const song = newSong(wsId);
    await insertRecord("songs", song);
    select(song.id);
  };

  // Atajo desde la paleta: /app/letras?new=1
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- acción disparada por la URL (?new=1)
    if (params.get("new") === "1" && songs && canEdit) void create();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get("new"), songs === undefined]);

  // El asistente cambió la canción abierta: cuando llega la versión nueva, el editor arranca de cero con ella
  // para no pisarla con su borrador.
  const [replaced, setReplaced] = useState<SongReplaced | null>(null);
  useEffect(() => {
    const onReplaced = (e: Event) => setReplaced((e as CustomEvent<SongReplaced>).detail);
    window.addEventListener(SONG_REPLACED, onReplaced);
    return () => window.removeEventListener(SONG_REPLACED, onReplaced);
  }, []);
  const revision = selected && replaced?.id === selected.id && selected._rev >= replaced.rev ? replaced.rev : 0;

  const limit = PLANS[plan].maxSongs;

  return (
    <ServiceDndProvider service={service} onInsert={onInsert}>
    <div className={cn("grid h-full min-h-0 grid-cols-1 gap-2 p-2 md:grid-cols-[300px_minmax(0,1fr)]", showService && "lg:grid-cols-[280px_minmax(0,1fr)_300px]")}>
      <Panel className="flex min-h-[300px] flex-col overflow-hidden md:min-h-0">
        <div className="flex items-center gap-1 border-b border-border p-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} className="h-9 pl-9" />
          </div>
          {canEdit ? (
            <>
              <Button size="icon" variant="ghost" onClick={() => setFinderOpen(true)} data-tour="find-lyrics" aria-label={t("finder.title")} title={t("finder.title")}>
                <Globe />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setImportOpen(true)} data-tour="import-songs" aria-label={t("songs.import")} title={t("songs.import")}>
                <FileUp />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={toggleService}
                aria-pressed={showService}
                aria-label={t("dnd.servicePanelHint")}
                title={t("dnd.servicePanelHint")}
                className={cn("max-lg:hidden", showService && "bg-accent/15 text-fg")}
              >
                <ListMusic />
              </Button>
              <Button size="icon" variant="primary" className="relative" onClick={() => void create()} data-tour="new-song" aria-label={t("songs.new")} title={t("songs.new")}>
                <Plus />
                {canAdd(plan, "songs", songs?.length ?? 0) ? null : <LimitCrown plan={plan} size="xs" className="absolute -right-1 -top-1" />}
              </Button>
            </>
          ) : null}
        </div>
        {limitHit ? <UpgradeNotice kind="songs" plan={plan} className="m-2" /> : null}
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {songs && filtered.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">{t("songs.empty")}</li> : null}
          {filtered.map((song) => (
            <SongListItem key={song.id} song={song} selected={song.id === selectedId} canEdit={canEdit} onOpen={() => select(song.id)} />
          ))}
        </ul>
        <div className="border-t border-border px-3 py-2 text-xs text-muted">
          {t("plan.usageSongs")}: {songs?.length ?? 0}
          {limit !== null ? ` / ${limit}` : ""}
        </div>
      </Panel>

      <Panel className="min-h-0 overflow-y-auto">
        {selected ? (
          <SongEditor
            key={`${selected.id}:${revision}`}
            song={selected}
            readOnly={!canEdit}
            linesPerSlide={prefs.linesPerSlide}
            plan={plan}
            initialSlide={Number(params.get("slide")) || 0}
            onDelete={async () => {
              await softDelete("songs", selected.id);
              select(null);
              toast(t("songs.deleted"));
            }}
          />
        ) : (
          <EmptyState icon={<Music />} title={songs && songs.length === 0 ? t("songs.empty") : t("songs.title")}>
            {canEdit ? (
              <div className="flex gap-2">
                <Button variant="primary" onClick={() => void create()}>
                  <Plus /> {t("songs.new")}
                </Button>
                <Button onClick={() => setImportOpen(true)}>
                  <FileUp /> {t("common.import")}
                </Button>
              </div>
            ) : null}
          </EmptyState>
        )}
      </Panel>

      {showService ? (
        <Panel className="hidden min-h-0 flex-col overflow-hidden lg:flex" aria-label={t("dnd.servicePanel")}>
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
            <ListMusic className="size-4 text-sand" />
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{service?.title || t("dnd.servicePanel")}</p>
          </div>
          <ServiceDropArea className="min-h-0 flex-1 overflow-y-auto" data-testid="letras-service">
            {service && service.items.length ? (
              <Playlist service={service} songs={songs} selectedId={null} onSelect={() => undefined} editable={canEdit} />
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted">{t("dnd.dropHere")}</p>
            )}
          </ServiceDropArea>
        </Panel>
      ) : null}

      <LyricsFinder
        open={finderOpen}
        onOpenChange={setFinderOpen}
        license={brand.church.ccliLicense}
        onAdd={(data) => {
          setFinderOpen(false);
          setFound({ key: Date.now(), data });
          setImportOpen(true);
        }}
      />
      <ImportDialog
        key={found?.key ?? 0}
        initial={found?.data}
        open={importOpen}
        onOpenChange={setImportOpen}
        workspaceId={wsId}
        plan={plan}
        songCount={songs?.length ?? 0}
        onImported={(first, count) => {
          setFound(null);
          toast(t("songs.importDone", { count }));
          if (first) select(first);
        }}
      />
    </div>
    </ServiceDndProvider>
  );
}

export default function SongsPage() {
  return (
    <Suspense>
      <SongsInner />
    </Suspense>
  );
}

