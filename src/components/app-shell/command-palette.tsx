"use client";

import { Command } from "cmdk";
import { BookOpen, Monitor, Moon, Music, Plus, Settings, CalendarDays, Presentation, Square, Image as ImageIcon, Eraser } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useSongs, usePrefs } from "@/lib/db/hooks";
import { parseReference, formatReference } from "@/lib/bible/reference";
import { scriptureToSlides } from "@/lib/services/slides";
import { useCurrentService } from "@/lib/services/current";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { openOutputWindow } from "@/lib/live/output-window";
import { useTheme } from "@/lib/theme";
import { useWorkspace } from "@/lib/workspace/workspace-provider";
import { uid } from "@/lib/utils";

const itemClass =
  "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-fg aria-selected:bg-accent/15 aria-selected:text-fg [&_svg]:size-4 [&_svg]:text-muted";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { current } = useWorkspace();
  const songs = useSongs(current?.id);
  const [prefs] = usePrefs(current?.id);
  const { addItem } = useCurrentService(current?.id);
  const live = useLive();
  const [, , toggleTheme] = useTheme();
  const [query, setQuery] = useState("");

  const ref = useMemo(() => parseReference(query, locale), [query, locale]);
  const close = (o: boolean) => {
    if (!o) setQuery("");
    onOpenChange(o);
  };
  const run = (fn: () => void | Promise<void>) => {
    close(false);
    void fn();
  };

  const go = (path: string) => run(() => router.push(path));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent title={t("palette.placeholder")} className="w-[min(92vw,640px)] p-0 [&>div:first-child]:hidden">
        <Command label={t("palette.placeholder")} className="overflow-hidden rounded-[var(--radius-panel)]" shouldFilter={!ref}>
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder={t("palette.placeholder")}
            className="h-14 w-full border-b border-border bg-transparent px-4 text-base outline-none placeholder:text-muted"
            autoFocus
          />
          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted">{t("bible.noResults")}</Command.Empty>

            {ref ? (
              <Command.Group heading={t("palette.bible")} className="text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
                <Command.Item
                  value={`project ${query}`}
                  className={itemClass}
                  onSelect={() =>
                    run(async () => {
                      const slides = await scriptureToSlides(formatReference(ref, locale), prefs.bibleVersion, { maxLines: prefs.linesPerSlide, locale }, uid());
                      if (slides[0]) live.goLive(slides[0], { itemId: null, index: 0 });
                    })
                  }
                >
                  <Presentation /> {t("bible.project")}: {formatReference(ref, locale)}
                </Command.Item>
                <Command.Item
                  value={`add ${query}`}
                  className={itemClass}
                  onSelect={() =>
                    run(async () => {
                      await addItem(
                        { id: uid(), kind: "scripture", reference: formatReference(ref, locale), version_id: prefs.bibleVersion, duration_sec: 120 },
                        t("services.defaultTitle"),
                      );
                    })
                  }
                >
                  <Plus /> {t("songs.addToService")}: {formatReference(ref, locale)}
                </Command.Item>
              </Command.Group>
            ) : null}

            <Command.Group heading={t("palette.actions")} className="text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
              <Command.Item className={itemClass} onSelect={() => go("/app")}>
                <Presentation /> {t("palette.go", { page: t("nav.present") })}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => go("/app/letras")}>
                <Music /> {t("palette.go", { page: t("nav.songs") })}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => go("/app/biblia")}>
                <BookOpen /> {t("palette.go", { page: t("nav.bible") })}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => go("/app/servicios")}>
                <CalendarDays /> {t("palette.go", { page: t("nav.services") })}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => go("/app/ajustes")}>
                <Settings /> {t("palette.go", { page: t("nav.settings") })}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => go("/app/letras?new=1")}>
                <Plus /> {t("songs.new")}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => run(() => openOutputWindow().then(() => undefined))}>
                <Monitor /> {t("present.openOutput")}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => run(live.toggleBlackout)}>
                <Square /> {t("present.black")}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => run(live.toggleLogo)}>
                <ImageIcon /> {t("present.logo")}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => run(live.toggleClear)}>
                <Eraser /> {t("present.clear")}
              </Command.Item>
              <Command.Item className={itemClass} onSelect={() => run(toggleTheme)}>
                <Moon /> {t("palette.toggleTheme")}
              </Command.Item>
            </Command.Group>

            {songs && songs.length > 0 && !ref ? (
              <Command.Group heading={t("palette.songs")} className="text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
                {songs.map((song) => (
                  <Command.Item
                    key={song.id}
                    value={`${song.title} ${song.author} ${song.tags.join(" ")}`}
                    className={itemClass}
                    onSelect={() => go(`/app/letras?id=${song.id}`)}
                  >
                    <Music />
                    <span className="truncate">{song.title || t("common.untitled")}</span>
                    {song.author ? <span className="ml-auto truncate text-xs text-muted">{song.author}</span> : null}
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
