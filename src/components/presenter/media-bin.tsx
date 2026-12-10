"use client";

import { Ban, Film, Image as ImageIcon, Megaphone, Pencil, Play, Sparkles, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { Background } from "@/lib/live/types";
import { deckToSlides, seedLoops, useDecks, useLoops, useMediaList, useMediaUrl } from "@/lib/media/store";
import { cn } from "@/lib/utils";

function Tile({
  active,
  onClick,
  label,
  children,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <button onClick={onClick} className="group w-40 shrink-0 text-left" aria-pressed={active} title={label}>
      <div
        className={cn(
          "lift relative aspect-video overflow-hidden rounded-md bg-black outline-offset-2",
          active ? "outline outline-2 outline-select" : "outline outline-1 outline-white/5 group-hover:outline-muted",
        )}
      >
        {children}
        {badge ? <span className="absolute left-1 top-1">{badge}</span> : null}
      </div>
      <p className={cn("mt-1 truncate text-[12px]", active ? "text-fg" : "text-muted group-hover:text-fg")}>{label}</p>
    </button>
  );
}

function MediaThumb({ id }: { id: string }) {
  const url = useMediaUrl(id, "thumb");
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null;
}

export function MediaBin({ workspaceId }: { workspaceId: string }) {
  const { t } = useI18n();
  const live = useLive();
  const [tab, setTab] = useState<"bg" | "ann">("bg");
  const loops = useLoops(workspaceId);
  const media = useMediaList(workspaceId);
  const decks = useDecks(workspaceId);
  const bg = live.state.background;

  useEffect(() => {
    void seedLoops(workspaceId);
  }, [workspaceId]);

  const set = (next: Background) => live.setBackground(bg?.id === next.id ? null : next);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border px-2">
        {(
          [
            ["bg", t("media.backgrounds"), <Film key="i" />],
            ["ann", t("nav.announcements"), <Megaphone key="i" />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium [&_svg]:size-3.5",
              tab === key ? "bg-surface-2 text-fg" : "text-muted hover:text-fg",
            )}
          >
            {icon}
            {label}
          </button>
        ))}
        <Link
          href={tab === "bg" ? "/app/medios" : "/app/anuncios"}
          className="ml-auto flex h-7 items-center gap-1.5 px-2 text-[12px] text-muted hover:text-fg [&_svg]:size-3.5"
        >
          {tab === "bg" ? <Sparkles /> : <Pencil />}
          {tab === "bg" ? t("media.createLoop") : t("ann.edit")}
        </Link>
      </div>
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto overflow-y-hidden p-3">
        {tab === "bg" ? (
          <>
            <Tile active={!bg} onClick={() => live.setBackground(null)} label={t("media.none")}>
              <div className="flex h-full items-center justify-center text-muted">
                <Ban className="size-5" />
              </div>
            </Tile>
            {(loops ?? []).map((l) => (
              <Tile
                key={l.id}
                active={bg?.id === l.id}
                onClick={() => set({ kind: "loop", id: l.id, name: l.name, loop: l.config })}
                label={l.name}
                badge={<Sparkles className="size-3.5 text-white/80" />}
              >
                <LoopCanvas config={l.config} still={bg?.id !== l.id} maxWidth={320} />
              </Tile>
            ))}
            {(media ?? []).map((m) => (
              <Tile
                key={m.id}
                active={bg?.id === m.id}
                onClick={() => set({ kind: "media", id: m.id, name: m.name, mediaType: m.type })}
                label={m.name}
                badge={m.type === "video" ? <Film className="size-3.5 text-white/80" /> : <ImageIcon className="size-3.5 text-white/80" />}
              >
                <MediaThumb id={m.id} />
              </Tile>
            ))}
          </>
        ) : (decks ?? []).length === 0 ? (
          <p className="m-auto text-sm text-muted">
            {t("ann.empty")}{" "}
            <Link href="/app/anuncios" className="text-accent underline-offset-2 hover:underline">
              {t("ann.newDeck")}
            </Link>
          </p>
        ) : (
          (decks ?? []).map((d) => {
            const playing = live.state.rotation?.deckId === d.id;
            const first = d.slides[0];
            return (
              <Tile
                key={d.id}
                active={playing}
                onClick={() =>
                  playing ? live.stopRotation() : live.startRotation({ id: d.id, name: d.name, intervalSec: d.interval_sec }, deckToSlides(d))
                }
                label={`${d.name} · ${d.slides.length}`}
                badge={
                  playing ? (
                    <span className="flex items-center gap-1 rounded bg-select px-1 text-[9px] font-bold text-black">
                      <Square className="size-2.5 fill-current" /> {t("ann.playing")}
                    </span>
                  ) : (
                    <Play className="size-3.5 text-white/80" />
                  )
                }
              >
                <div className="flex h-full flex-col items-center justify-center gap-1 bg-[#071a1f] p-2 text-center">
                  <span className="font-display line-clamp-2 text-[14px] leading-tight text-white">{first?.title || d.name}</span>
                  {first?.body ? <span className="line-clamp-1 text-[10px] text-white/60">{first.body}</span> : null}
                </div>
              </Tile>
            );
          })
        )}
      </div>
    </div>
  );
}
