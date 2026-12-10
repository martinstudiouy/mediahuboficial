"use client";

import { BookOpen, Images, Music, Plus, Presentation, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { formatReference } from "@/lib/bible/reference";
import { useBible, useBibleQuery } from "@/lib/bible/use-bible";
import { BIBLE_VERSIONS } from "@/lib/bible/versions";
import type { ServiceItem, Song } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { startDrag } from "@/lib/library/drag";
import { scriptureToSlides } from "@/lib/services/slides";
import { MediaLibrary } from "./media-library";
import { cn, normalize, toSuperscript, uid } from "@/lib/utils";

export type LibraryTab = "songs" | "bible" | "media";

export function LibraryPanel({
  workspaceId,
  songs,
  bibleVersion,
  onBibleVersion,
  linesPerSlide,
  onAdd,
  canEdit,
}: {
  workspaceId: string;
  songs: Song[] | undefined;
  bibleVersion: string;
  onBibleVersion: (id: string) => void;
  linesPerSlide: number;
  onAdd: (item: ServiceItem) => void;
  canEdit: boolean;
}) {
  const { t, locale } = useI18n();
  const live = useLive();
  const [tab, setTab] = useState<LibraryTab>(() =>
    typeof window !== "undefined" ? ((localStorage.getItem("mediahub-library-tab") as LibraryTab | null) ?? "songs") : "songs",
  );
  const pickTab = (key: LibraryTab) => {
    setTab(key);
    localStorage.setItem("mediahub-library-tab", key);
  };
  const [songQuery, setSongQuery] = useState("");
  const [bibleQuery, setBibleQuery] = useState("");
  const { bible, loading } = useBible(tab === "bible" ? bibleVersion : null);
  const result = useBibleQuery(bibleQuery, bible);

  const filtered = useMemo(() => {
    const q = normalize(songQuery.trim());
    if (!q) return songs ?? [];
    return (songs ?? []).filter((s) => normalize(`${s.title} ${s.author} ${s.tags.join(" ")}`).includes(q));
  }, [songs, songQuery]);

  const addSong = (song: Song) =>
    onAdd({ id: uid(), kind: "song", song_id: song.id, arrangement_id: song.arrangements[0]?.id ?? null, duration_sec: 300 });

  const projectRef = async (reference: string) => {
    const slides = await scriptureToSlides(reference, bibleVersion, { maxLines: linesPerSlide, locale }, uid());
    if (slides[0]) live.goLive(slides[0], { itemId: null, index: 0 });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex gap-1 border-b border-border p-1.5" role="tablist" data-tour="library">
        {(["songs", "bible", "media"] as const).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => pickTab(key)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-[13px] [&_svg]:size-3.5",
              tab === key ? "bg-surface-2 text-fg shadow-sm" : "text-muted hover:text-fg",
            )}
          >
            {key === "songs" ? <Music /> : key === "bible" ? <BookOpen /> : <Images />}
            {key === "songs" ? t("nav.songs") : key === "bible" ? t("nav.bible") : t("nav.media")}
          </button>
        ))}
      </div>

      {tab === "media" ? (
        <MediaLibrary workspaceId={workspaceId} canEdit={canEdit} onAdd={onAdd} />
      ) : tab === "songs" ? (
        <>
          <div className="relative p-2">
            <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={songQuery} onChange={(e) => setSongQuery(e.target.value)} placeholder={t("common.search")} className="h-9 pl-9" />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {filtered.length === 0 ? <li className="px-2 py-6 text-center text-sm text-muted">{t("songs.empty")}</li> : null}
            {filtered.map((song) => (
              <li
                key={song.id}
                className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-2"
                onDoubleClick={() => canEdit && addSong(song)}
                draggable={canEdit}
                onDragStart={(e) => startDrag(e, { type: "song", id: song.id, arrangement_id: song.arrangements[0]?.id ?? null })}
                title={canEdit ? t("library.songHint") : undefined}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{song.title || t("common.untitled")}</p>
                  <p className="truncate text-xs text-muted">{[song.author, song.key].filter(Boolean).join(" · ")}</p>
                </div>
                {canEdit ? (
                  <Button size="icon-sm" variant="ghost" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => addSong(song)} aria-label={t("songs.addToService")}>
                    <Plus />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="space-y-2 p-2">
            <Select value={bibleVersion} onChange={(e) => onBibleVersion(e.target.value)} className="h-9" aria-label={t("bible.version")}>
              {BIBLE_VERSIONS.filter((v) => v.bundled).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.abbreviation} · {v.name}
                </option>
              ))}
            </Select>
            <Input value={bibleQuery} onChange={(e) => setBibleQuery(e.target.value)} placeholder={t("bible.referencePlaceholder")} className="h-9" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 text-sm">
            {loading ? <p className="px-2 py-4 text-muted">{t("common.loading")}</p> : null}
            {result.mode === "reference" ? (
              <div className="space-y-2">
                <div
                  className="flex items-center justify-between gap-2 px-1"
                  draggable={canEdit}
                  onDragStart={(e) => startDrag(e, { type: "scripture", reference: formatReference(result.ref, locale), version_id: bibleVersion })}
                  title={canEdit ? t("library.verseHint") : undefined}
                >
                  <p className="cursor-grab font-medium">{formatReference(result.ref, locale)}</p>
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => void projectRef(formatReference(result.ref, locale))} aria-label={t("bible.project")} title={t("bible.project")}>
                      <Presentation />
                    </Button>
                    {canEdit ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t("songs.addToService")}
                        title={t("songs.addToService")}
                        onClick={() => onAdd({ id: uid(), kind: "scripture", reference: formatReference(result.ref, locale), version_id: bibleVersion, duration_sec: 120 })}
                      >
                        <Plus />
                      </Button>
                    ) : null}
                  </div>
                </div>
                {result.verses.length === 0 ? <p className="px-1 text-muted">{t("bible.notFound")}</p> : null}
                <p className="px-1 leading-relaxed text-muted">
                  {result.verses.map((v) => (
                    <span key={`${v.chapter}:${v.verse}`}>
                      <span className="text-accent">{toSuperscript(v.verse)}</span> {v.text}{" "}
                    </span>
                  ))}
                </p>
              </div>
            ) : result.mode === "text" ? (
              <ul className="space-y-1">
                {result.hits.length === 0 ? <li className="px-1 text-muted">{t("bible.noResults")}</li> : null}
                {result.hits.map((hit) => (
                  <li key={hit.reference}>
                    <button className="w-full rounded-md px-2 py-1.5 text-left hover:bg-surface-2" onClick={() => setBibleQuery(hit.reference)}>
                      <span className="block text-xs font-medium text-accent">{hit.reference}</span>
                      <span className="line-clamp-2 text-muted">{hit.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
