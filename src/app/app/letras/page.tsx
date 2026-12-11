"use client";

import { FileUp, Globe, Music, Plus, Search, CloudOff } from "lucide-react";
import { LyricsFinder, type FoundLyrics } from "@/components/songs/lyrics-finder";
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

  const limit = PLANS[plan].maxSongs;

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-2 p-2 md:grid-cols-[300px_minmax(0,1fr)]">
      <Panel className="flex min-h-[300px] flex-col overflow-hidden md:min-h-0">
        <div className="flex items-center gap-1 border-b border-border p-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} className="h-9 pl-9" />
          </div>
          {canEdit ? (
            <>
              <Button size="icon" variant="ghost" onClick={() => setFinderOpen(true)} aria-label={t("finder.title")} title={t("finder.title")}>
                <Globe />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setImportOpen(true)} aria-label={t("songs.import")} title={t("songs.import")}>
                <FileUp />
              </Button>
              <Button size="icon" variant="primary" onClick={() => void create()} aria-label={t("songs.new")} title={t("songs.new")}>
                <Plus />
              </Button>
            </>
          ) : null}
        </div>
        {limitHit ? <UpgradeNotice kind="songs" plan={plan} className="m-2" /> : null}
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {songs && filtered.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">{t("songs.empty")}</li> : null}
          {filtered.map((song) => (
            <li key={song.id}>
              <button
                onClick={() => select(song.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left",
                  song.id === selectedId ? "bg-accent/10 text-fg" : "hover:bg-surface-2",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{song.title || t("common.untitled")}</p>
                  <p className="truncate text-xs text-muted">{[song.author, song.key, song.bpm ? `${song.bpm} BPM` : ""].filter(Boolean).join(" · ")}</p>
                </div>
                {song._syncError ? <CloudOff className="size-3.5 shrink-0 text-warn" aria-label={t("songs.syncLimit")} /> : null}
              </button>
            </li>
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
            key={selected.id}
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
  );
}

export default function SongsPage() {
  return (
    <Suspense>
      <SongsInner />
    </Suspense>
  );
}

