"use client";

import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus, Trash2, X, CloudOff, Redo2, Scissors, Undo2, Merge, PenLine } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UndoStack } from "@/lib/songs/history";
import { StylePanel } from "@/components/songs/style-panel";
import { useBrandKit } from "@/lib/brand/store";
import { cleanStyle, mergeSectionAt, mergeStyles, replaceChunk, splitSectionAt, type LyricStyle, type StyleScope } from "@/lib/songs/style";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAutosave } from "@/lib/db/autosave";
import type { Arrangement, SectionType, Song, SongSection } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import type { PlanId } from "@/lib/plans";
import { songToSlides } from "@/lib/services/slides";
import { SECTION_LABELS, SECTION_TYPES, sectionShort } from "@/lib/songs/sections";
import { cn, uid } from "@/lib/utils";

function Chip({ id, label, onRemove }: { id: string; label: string; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const { t } = useI18n();
  return (
    <span
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "inline-flex cursor-grab items-center gap-1 rounded-md border border-border bg-surface-2 py-1 pl-2 pr-1 font-mono text-xs active:cursor-grabbing",
        isDragging && "z-10 border-accent shadow-lg",
      )}
      {...attributes}
      {...listeners}
    >
      {label}
      <button
        className="rounded p-0.5 text-muted hover:text-live"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onRemove}
        aria-label={t("a11y.remove")}
      >
        <X className="size-3" />
      </button>
    </span>
  );
}

/** Montar con `key={song.id}`: el borrador se reinicia solo al cambiar de canción. */
export function SongEditor({
  song,
  readOnly,
  linesPerSlide,
  plan,
  initialSlide = 0,
  onDelete,
}: {
  song: Song;
  readOnly: boolean;
  linesPerSlide: number;
  plan: PlanId;
  /** Diapositiva elegida al abrir (desde la cabina). */
  initialSlide?: number;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const save = useAutosave<Song>("songs", song.id);
  const [draft, setDraft] = useState<Song>(song);
  const [arrangementId, setArrangementId] = useState<string | null>(song.arrangements[0]?.id ?? null);
  const [tagsText, setTagsText] = useState(song.tags.join(", "));

  // Errores de sincronización se leen del registro guardado.
  const syncError = song._syncError;

  // Deshacer / rehacer: fotos de secciones, estilo y arreglos.
  type Snap = Pick<Song, "sections" | "style" | "arrangements">;
  const [history] = useState(() => new UndoStack<Snap>());
  const [, bump] = useState(0);

  const change = <K extends keyof Song>(key: K, value: Song[K]) => {
    if (key === "sections" || key === "style" || key === "arrangements") {
      history.record({ sections: draft.sections, style: draft.style, arrangements: draft.arrangements });
      bump((n) => n + 1);
    }
    setDraft((d) => ({ ...d, [key]: value }));
    save({ [key]: value } as Partial<Song>);
  };

  const step = useCallback(
    (dir: "undo" | "redo") => {
      const cur: Snap = { sections: draft.sections, style: draft.style, arrangements: draft.arrangements };
      const s = dir === "undo" ? history.undo(cur) : history.redo(cur);
      if (!s) return;
      setDraft((d) => ({ ...d, ...s }));
      save({ sections: s.sections, style: s.style, arrangements: s.arrangements });
      bump((n) => n + 1);
    },
    [draft, history, save],
  );
  const undo = useCallback(() => step("undo"), [step]);
  const redo = useCallback(() => step("redo"), [step]);

  // Ctrl/Cmd+Z y Ctrl/Cmd+Shift+Z (en los campos de texto queda el deshacer nativo).
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, readOnly]);

  const setSections = (sections: SongSection[]) => change("sections", sections);
  const setArrangements = (arrangements: Arrangement[]) => change("arrangements", arrangements);

  const arrangement = draft.arrangements.find((a) => a.id === arrangementId) ?? draft.arrangements[0] ?? null;
  const sectionById = useMemo(() => new Map(draft.sections.map((s) => [s.id, s])), [draft.sections]);

  const updateArrangement = (order: string[]) => {
    if (!arrangement) {
      const created: Arrangement = { id: uid(), name: locale === "en" ? "Default" : "Predeterminado", order };
      setArrangements([created]);
      setArrangementId(created.id);
      return;
    }
    setArrangements(draft.arrangements.map((a) => (a.id === arrangement.id ? { ...a, order } : a)));
  };

  // Chips: ids únicos por posición (una sección puede repetirse).
  const chips = (arrangement?.order ?? []).map((sectionId, i) => ({ key: `${sectionId}#${i}`, sectionId }));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id || !arrangement) return;
    const from = chips.findIndex((c) => c.key === e.active.id);
    const to = chips.findIndex((c) => c.key === e.over!.id);
    updateArrangement(arrayMove(arrangement.order, from, to));
  };

  const addSection = () => {
    const verses = draft.sections.filter((s) => s.type === "verse").length;
    const section: SongSection = { id: uid(), type: "verse", label: `${SECTION_LABELS[locale].verse} ${verses + 1}`, text: "" };
    setSections([...draft.sections, section]);
    updateArrangement([...(arrangement?.order ?? []), section.id]);
  };

  const removeSection = (id: string) => {
    setSections(draft.sections.filter((s) => s.id !== id));
    setArrangements(draft.arrangements.map((a) => ({ ...a, order: a.order.filter((x) => x !== id) })));
  };

  const brand = useBrandKit(song.workspace_id);
  const slides = useMemo(
    () => songToSlides(draft, arrangement?.id ?? null, { maxLines: linesPerSlide, locale, ccliLicense: brand.church.showLicense ? brand.church.ccliLicense : "" }),
    [draft, arrangement?.id, linesPerSlide, locale, brand.church],
  );

  const [sel, setSel] = useState(initialSlide);
  const [scope, setScope] = useState<StyleScope>(initialSlide ? "slide" : "song");
  const [editing, setEditing] = useState<string | null>(null);
  const selIndex = Math.min(sel, Math.max(slides.length - 1, 0));
  const current = slides[selIndex] ?? null;
  const currentSection = current?.ref ? draft.sections.find((x) => x.id === current.ref!.sectionId) ?? null : null;
  const slideKey = current?.ref ? String(current.ref.index) : null;

  const scopeValue: LyricStyle =
    (scope === "song" ? draft.style : scope === "section" ? currentSection?.style : slideKey ? currentSection?.slide_styles?.[slideKey] : undefined) ?? {};
  const effective: LyricStyle = mergeStyles(draft.style, currentSection?.style, slideKey ? currentSection?.slide_styles?.[slideKey] : undefined) ?? {};

  const patchSection = (id: string, fn: (s: SongSection) => SongSection) => setSections(draft.sections.map((x) => (x.id === id ? fn(x) : x)));

  const setScopeStyle = (st: LyricStyle) => {
    const clean = cleanStyle(st);
    if (scope === "song") return change("style", clean);
    if (!currentSection) return;
    if (scope === "section") return patchSection(currentSection.id, (x) => ({ ...x, style: clean }));
    if (!slideKey) return;
    patchSection(currentSection.id, (x) => {
      const per = { ...x.slide_styles };
      if (clean) per[slideKey] = clean;
      else delete per[slideKey];
      return { ...x, slide_styles: Object.keys(per).length ? per : undefined };
    });
  };

  const commitInline = () => {
    if (editing === null || !current || !currentSection) return setEditing(null);
    const next = editing.split("\n").map((l) => l.trim());
    if (next.join("\n") !== current.lines.join("\n")) patchSection(currentSection.id, (x) => ({ ...x, text: replaceChunk(x.text, current.lines, next) }));
    setEditing(null);
  };

  const splitCurrent = () => {
    if (!current || !currentSection || current.lines.length < 2) return;
    const at = Math.ceil(current.lines.length / 2);
    patchSection(currentSection.id, (x) => {
      // Si la sección tenía más líneas por diapositiva (por una unión), se respeta el corte nuevo.
      const text = splitSectionAt(x.text, current.lines, at);
      return { ...x, text };
    });
  };

  const nextSlide = slides[selIndex + 1];
  const canMerge = !!current && !!nextSlide && nextSlide.ref?.sectionId === current.ref?.sectionId;
  const mergeNext = () => {
    if (!canMerge || !currentSection || !current || !nextSlide) return;
    const res = mergeSectionAt(currentSection.text, current.lines, nextSlide.lines);
    if (res.merged) {
      // Sin corte manual entre las dos, igual pueden partirse por el límite de líneas: se agranda para esta sección.
      const total = current.lines.length + nextSlide.lines.length;
      const per = Math.max(currentSection.lines_per_slide ?? linesPerSlide, total);
      patchSection(currentSection.id, (x) => ({ ...x, text: res.text, lines_per_slide: per > linesPerSlide ? per : x.lines_per_slide }));
    } else {
      patchSection(currentSection.id, (x) => ({ ...x, lines_per_slide: Math.max(x.lines_per_slide ?? linesPerSlide, current.lines.length + nextSlide.lines.length) }));
    }
  };

  return (
    <div className="grid gap-6 p-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-6">
        {syncError?.startsWith("PLAN_LIMIT") ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm text-warn">
              <CloudOff className="size-4" /> {t("songs.syncLimit")}
            </p>
            <UpgradeNotice kind="songs" plan={plan} />
          </div>
        ) : null}

        <div className="flex items-start gap-3">
          <input
            value={draft.title}
            onChange={(e) => change("title", e.target.value)}
            placeholder={t("songs.fieldTitle")}
            aria-label={t("songs.fieldTitle")}
            readOnly={readOnly}
            className="font-display min-w-0 flex-1 bg-transparent text-3xl outline-none placeholder:text-muted/50"
          />
          {!readOnly ? (
            <Button variant="ghost" size="icon" onClick={onDelete} aria-label={t("common.delete")} title={t("common.delete")}>
              <Trash2 />
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Label htmlFor="song-author">{t("songs.fieldAuthor")}</Label>
            <Input id="song-author" value={draft.author} readOnly={readOnly} onChange={(e) => change("author", e.target.value)} />
          </div>
          <div>
            <Label htmlFor="song-key">{t("songs.fieldKey")}</Label>
            <Input id="song-key" value={draft.key} readOnly={readOnly} maxLength={8} onChange={(e) => change("key", e.target.value)} />
          </div>
          <div>
            <Label htmlFor="song-bpm">{t("songs.fieldBpm")}</Label>
            <Input
              id="song-bpm"
              inputMode="numeric"
              value={draft.bpm ?? ""}
              readOnly={readOnly}
              onChange={(e) => {
                const n = e.target.value.replace(/\D/g, "");
                change("bpm", n ? Math.min(Number(n), 400) : null);
              }}
            />
          </div>
          <div>
            <Label htmlFor="song-ccli">{t("songs.fieldCcli")}</Label>
            <Input id="song-ccli" value={draft.ccli} readOnly={readOnly} onChange={(e) => change("ccli", e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="col-span-2 md:col-span-4">
            <Label htmlFor="song-tags">{t("songs.fieldTags")}</Label>
            <Input
              id="song-tags"
              value={tagsText}
              readOnly={readOnly}
              placeholder={t("songs.tagsHint")}
              onChange={(e) => {
                setTagsText(e.target.value);
                change("tags", e.target.value.split(",").map((x) => x.trim()).filter(Boolean));
              }}
            />
          </div>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{t("songs.arrangement")}</h3>
            {draft.arrangements.length > 0 ? (
              <div className="flex items-center gap-2">
                <Select value={arrangement?.id ?? ""} onChange={(e) => setArrangementId(e.target.value)} className="h-8 w-48" aria-label={t("songs.arrangement")}>
                  {draft.arrangements.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
                {!readOnly ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const created: Arrangement = { id: uid(), name: `${t("songs.arrangement")} ${draft.arrangements.length + 1}`, order: draft.sections.map((s) => s.id) };
                      setArrangements([...draft.arrangements, created]);
                      setArrangementId(created.id);
                    }}
                  >
                    <Plus /> {t("songs.newArrangement")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={chips.map((c) => c.key)} strategy={horizontalListSortingStrategy}>
              <div className="flex min-h-10 flex-wrap gap-1.5 rounded-lg border border-border bg-surface p-2">
                {chips.map((chip, i) => {
                  const s = sectionById.get(chip.sectionId);
                  return s ? (
                    <Chip
                      key={chip.key}
                      id={chip.key}
                      label={sectionShort(s.type, s.label)}
                      onRemove={() => updateArrangement(arrangement!.order.filter((_, idx) => idx !== i))}
                    />
                  ) : null;
                })}
              </div>
            </SortableContext>
          </DndContext>
          {!readOnly && draft.sections.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">{t("songs.arrangementHint")}</span>
              {draft.sections.map((s) => (
                <button
                  key={s.id}
                  className="rounded-md border border-dashed border-border px-2 py-0.5 font-mono text-xs text-muted hover:border-accent hover:text-fg"
                  onClick={() => updateArrangement([...(arrangement?.order ?? []), s.id])}
                >
                  + {sectionShort(s.type, s.label)}
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{t("songs.sections")}</h3>
            <span className="text-xs text-muted">{t("songs.sectionHint")}</span>
          </div>
          {draft.sections.map((section) => (
            <div key={section.id} className="rounded-lg border border-border bg-surface p-3">
              <div className="mb-2 flex items-center gap-2">
                <Select
                  value={section.type}
                  disabled={readOnly}
                  className="h-8 w-36"
                  aria-label={t("a11y.type")}
                  onChange={(e) => {
                    const type = e.target.value as SectionType;
                    const n = section.label.match(/\d+/)?.[0];
                    setSections(draft.sections.map((s) => (s.id === section.id ? { ...s, type, label: `${SECTION_LABELS[locale][type]}${n ? ` ${n}` : ""}` } : s)));
                  }}
                >
                  {SECTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {SECTION_LABELS[locale][type]}
                    </option>
                  ))}
                </Select>
                <Input
                  value={section.label}
                  readOnly={readOnly}
                  className="h-8 max-w-48"
                  aria-label={t("a11y.label")}
                  onChange={(e) => setSections(draft.sections.map((s) => (s.id === section.id ? { ...s, label: e.target.value } : s)))}
                />
                {!readOnly ? (
                  <Button size="icon-sm" variant="ghost" className="ml-auto" onClick={() => removeSection(section.id)} aria-label={t("common.delete")}>
                    <Trash2 />
                  </Button>
                ) : null}
              </div>
              <Textarea
                value={section.text}
                readOnly={readOnly}
                rows={Math.max(3, section.text.split("\n").length + 1)}
                className="resize-y border-transparent bg-surface-2/60 text-[15px]"
                onChange={(e) => setSections(draft.sections.map((s) => (s.id === section.id ? { ...s, text: e.target.value } : s)))}
              />
            </div>
          ))}
          {!readOnly ? (
            <Button variant="secondary" onClick={addSection}>
              <Plus /> {t("songs.addSection")}
            </Button>
          ) : null}
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-0 xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto xl:pr-1" aria-label={t("style.editor")}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t("songs.preview")} · {slides.length}
          </h3>
          {!readOnly ? (
            <div className="flex gap-1">
              <Button size="icon-sm" variant="ghost" onClick={undo} disabled={!history.canUndo} aria-label={t("style.undo")} title={`${t("style.undo")} (Ctrl+Z)`}>
                <Undo2 />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={redo} disabled={!history.canRedo} aria-label={t("style.redo")} title={`${t("style.redo")} (Ctrl+Shift+Z)`}>
                <Redo2 />
              </Button>
            </div>
          ) : null}
        </div>

        {current ? (
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-xl border border-border shadow-lg shadow-black/30" onDoubleClick={() => !readOnly && setEditing(current.lines.join("\n"))}>
              <SlideRenderer slide={current} brand={brand} />
              {editing !== null ? (
                <textarea
                  autoFocus
                  aria-label={t("style.editSlide")}
                  value={editing}
                  onChange={(e) => setEditing(e.target.value)}
                  onBlur={commitInline}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditing(null);
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) commitInline();
                  }}
                  className="absolute inset-0 resize-none bg-black/75 p-4 text-center text-[17px] leading-snug text-white outline-none ring-2 ring-inset ring-accent"
                />
              ) : null}
            </div>
            {!readOnly ? (
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setEditing(current.lines.join("\n"))}>
                  <PenLine /> {t("style.editText")}
                </Button>
                <Button size="sm" variant="secondary" onClick={splitCurrent} disabled={current.lines.length < 2}>
                  <Scissors /> {t("style.split")}
                </Button>
                <Button size="sm" variant="secondary" onClick={mergeNext} disabled={!canMerge}>
                  <Merge /> {t("style.merge")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex rounded-full bg-surface-2 p-1" role="tablist" aria-label={t("style.scope")}>
          {(["song", "section", "slide"] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              role="tab"
              aria-selected={scope === sc}
              disabled={sc !== "song" && !current}
              onClick={() => setScope(sc)}
              className={cn("press flex-1 rounded-full px-2 py-1 text-[12px]", scope === sc ? "bg-accent text-white shadow" : "text-muted hover:text-fg")}
            >
              {t(`style.scope.${sc}`)}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted">{t(`style.scopeHint.${scope}`, { name: currentSection?.label ?? "" })}</p>
        <StylePanel
          value={scopeValue}
          effective={effective}
          onChange={setScopeStyle}
          palette={[brand.palette.primary, brand.palette.secondary, ...brand.palette.accents]}
          disabled={readOnly}
        />

        <div className="grid grid-cols-3 gap-2 xl:grid-cols-2" role="listbox" aria-label={t("style.slides")}>
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              role="option"
              aria-selected={i === selIndex}
              onClick={() => {
                setSel(i);
                setEditing(null);
              }}
              className={cn("press overflow-hidden rounded-lg border text-left", i === selIndex ? "border-accent ring-2 ring-accent/50" : "border-border hover:border-accent/50")}
            >
              <SlideRenderer slide={slide} brand={brand} />
              <p className="flex items-center justify-between bg-surface-2 px-2 py-1 text-[11px] text-muted">
                <span className="truncate">{slide.label}</span>
                {slide.ref && draft.sections.find((x) => x.id === slide.ref!.sectionId)?.slide_styles?.[String(slide.ref.index)] ? <span className="size-1.5 rounded-full bg-orange" aria-label={t("style.hasOwn")} /> : null}
              </p>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
