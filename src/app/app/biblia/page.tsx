"use client";

import { BookPlus, Columns2, Plus, Presentation, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { BibleVersionsDialog } from "@/components/bible/bible-versions-dialog";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Panel } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { getPassage, splitPassage } from "@/lib/bible/data";
import { formatReference } from "@/lib/bible/reference";
import { useBible, useBibleQuery } from "@/lib/bible/use-bible";
import { useImportedVersions } from "@/lib/bible/imported";
import { BIBLE_VERSIONS, DEFAULT_VERSION_ID, usableVersions, versionInfo } from "@/lib/bible/versions";
import { usePrefs } from "@/lib/db/hooks";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { PLANS } from "@/lib/plans";
import { useCurrentService } from "@/lib/services/current";
import { toSuperscript, uid } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

export default function BiblePage() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { current, plan, canOperate, canEdit } = useWorkspace();
  const [prefs, setPrefs] = usePrefs(current!.id);
  const { addItem } = useCurrentService(current!.id);
  const live = useLive();
  const [query, setQuery] = useState("Jn 3:16-18");
  const [compare, setCompare] = useState(false);
  const [compareId, setCompareId] = useState("kjv");
  const [blocked, setBlocked] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const imported = useImportedVersions(current!.id);

  const primary = useBible(prefs.bibleVersion);
  const secondary = useBible(compare ? compareId : null);
  const result = useBibleQuery(query, primary.bible);

  const maxVersions = PLANS[plan].maxBibleVersions;
  const bundled = BIBLE_VERSIONS.filter((v) => v.bundled);
  const usable = usableVersions(imported, maxVersions);
  const selectable = [...bundled, ...imported];

  const slides = useMemo(() => {
    if (result.mode !== "reference") return [];
    const abbr = versionInfo(prefs.bibleVersion)?.abbreviation ?? "";
    return splitPassage(result.verses, result.ref, locale, abbr).map((s, i) => ({
      id: `bible:${i}`,
      kind: "scripture" as const,
      lines: [s.text],
      footer: s.reference,
    }));
  }, [result, prefs.bibleVersion, locale]);

  const compareVerses = useMemo(
    () => (result.mode === "reference" && secondary.bible ? getPassage(secondary.bible, result.ref) : []),
    [result, secondary.bible],
  );

  const pickVersion = (id: string, setter: (id: string) => void) => {
    if (!usable.some((v) => v.id === id)) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setter(id);
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-4 overflow-y-auto p-4">
      <Panel className="grid gap-3 p-4 md:grid-cols-[1fr_240px_auto_auto]">
        <div>
          <Label htmlFor="bible-q">{t("bible.reference")}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input id="bible-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("bible.referencePlaceholder")} className="pl-9 text-base" autoFocus />
          </div>
        </div>
        <div>
          <Label htmlFor="bible-v">{t("bible.version")}</Label>
          <Select id="bible-v" value={prefs.bibleVersion} onChange={(e) => pickVersion(e.target.value, (id) => setPrefs({ bibleVersion: id }))}>
            {bundled.map((v) => (
              <option key={v.id} value={v.id}>
                {v.abbreviation} · {v.name}
              </option>
            ))}
            {imported.length ? (
              <optgroup label={t("bibleImport.manage")}>
                {imported.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.abbreviation} · {v.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {BIBLE_VERSIONS.filter((v) => !v.bundled).map((v) => (
              <option key={v.id} value={v.id} disabled>
                {v.abbreviation} · {v.name} ({t("bible.licensed")})
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-end">
          <Button variant={compare ? "primary" : "secondary"} onClick={() => setCompare((c) => !c)} aria-pressed={compare}>
            <Columns2 /> {t("bible.compare")}
          </Button>
        </div>
        <div className="flex items-end">
          <Button onClick={() => setVersionsOpen(true)}>
            <BookPlus /> {canEdit ? t("bibleImport.open") : t("bibleImport.manage")}
          </Button>
        </div>
        {compare ? (
          <div className="md:col-start-2">
            <Label htmlFor="bible-c">{t("bible.compareWith")}</Label>
            <Select id="bible-c" value={compareId} onChange={(e) => pickVersion(e.target.value, setCompareId)}>
              {selectable.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.abbreviation} · {v.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        {blocked ? <UpgradeNotice kind="bible_versions" plan={plan} className="md:col-span-4" /> : null}
      </Panel>

      <BibleVersionsDialog
        open={versionsOpen}
        onOpenChange={setVersionsOpen}
        workspaceId={current!.id}
        plan={plan}
        canEdit={canEdit}
        onImported={(id) => {
          setVersionsOpen(false);
          // La importada entra en la lista de versiones permitidas recién en el próximo render.
          setBlocked(false);
          setPrefs({ bibleVersion: id });
        }}
        onDeleted={(id) => {
          if (prefs.bibleVersion === id) setPrefs({ bibleVersion: DEFAULT_VERSION_ID });
          if (compareId === id) setCompareId("kjv");
        }}
      />

      {primary.loading ? <p className="text-sm text-muted">{t("common.loading")}</p> : null}

      {result.mode === "reference" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-4xl">{formatReference(result.ref, locale)}</h1>
            <div className="flex gap-2">
              <Button
                variant="primary"
                disabled={slides.length === 0}
                onClick={() => slides[0] && live.goLive(slides[0], { itemId: null, index: 0 })}
              >
                <Presentation /> {t("bible.project")}
              </Button>
              {canOperate ? (
                <Button
                  disabled={result.verses.length === 0}
                  onClick={async () => {
                    await addItem(
                      { id: uid(), kind: "scripture", reference: formatReference(result.ref, locale), version_id: prefs.bibleVersion, duration_sec: 120 },
                      t("services.defaultTitle"),
                    );
                    toast(t("services.added"));
                  }}
                >
                  <Plus /> {t("songs.addToService")}
                </Button>
              ) : null}
            </div>
          </div>
          {result.verses.length === 0 ? <p className="text-sm text-muted">{t("bible.notFound")}</p> : null}
          <div className={compare ? "grid gap-4 md:grid-cols-2" : ""}>
            <Panel className="p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{versionInfo(prefs.bibleVersion)?.name}</p>
              <div className="space-y-2 text-[17px] leading-relaxed">
                {result.verses.map((v) => (
                  <p key={`${v.chapter}:${v.verse}`}>
                    <sup className="mr-1 text-xs text-accent">
                      {result.ref.chapter !== result.ref.endChapter ? `${v.chapter}:` : ""}
                      {v.verse}
                    </sup>
                    {v.text}
                  </p>
                ))}
              </div>
            </Panel>
            {compare ? (
              <Panel className="p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{versionInfo(compareId)?.name}</p>
                <div className="space-y-2 text-[17px] leading-relaxed">
                  {compareVerses.map((v) => (
                    <p key={`${v.chapter}:${v.verse}`}>
                      <sup className="mr-1 text-xs text-accent">{toSuperscript(v.verse)}</sup>
                      {v.text}
                    </p>
                  ))}
                </div>
              </Panel>
            ) : null}
          </div>
          {slides.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{t("bible.slides", { count: slides.length })}</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                {slides.map((slide, i) => (
                  <button
                    key={slide.id}
                    className="overflow-hidden rounded-lg border-2 border-transparent hover:border-accent/60"
                    onClick={() => live.goLive(slide, { itemId: null, index: i })}
                  >
                    <SlideRenderer slide={slide} />
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : result.mode === "text" ? (
        <Panel className="divide-y divide-border">
          <p className="px-4 py-2 text-xs text-muted">{t("bible.results", { count: result.hits.length })}</p>
          {result.hits.length === 0 ? <p className="px-4 py-6 text-sm text-muted">{t("bible.noResults")}</p> : null}
          {result.hits.map((hit) => (
            <button key={hit.reference} className="block w-full px-4 py-3 text-left hover:bg-surface-2" onClick={() => setQuery(hit.reference)}>
              <span className="text-sm font-medium text-accent">{hit.reference}</span>
              <span className="mt-0.5 block text-sm text-muted">{hit.text}</span>
            </button>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}
