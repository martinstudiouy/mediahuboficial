"use client";

import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus, Trash2, X, CloudOff } from "lucide-react";
import { useMemo, useState } from "react";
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
        aria-label="Quitar"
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
  onDelete,
}: {
  song: Song;
  readOnly: boolean;
  linesPerSlide: number;
  plan: PlanId;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const save = useAutosave<Song>("songs", song.id);
  const [draft, setDraft] = useState<Song>(song);
  const [arrangementId, setArrangementId] = useState<string | null>(song.arrangements[0]?.id ?? null);
  const [tagsText, setTagsText] = useState(song.tags.join(", "));

  // Errores de sincronización se leen del registro guardado.
  const syncError = song._syncError;

  const change = <K extends keyof Song>(key: K, value: Song[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    save({ [key]: value } as Partial<Song>);
  };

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

  const slides = useMemo(
    () => songToSlides(draft, arrangement?.id ?? null, { maxLines: linesPerSlide, locale }),
    [draft, arrangement?.id, linesPerSlide, locale],
  );

  return (
    <div className="grid gap-6 p-4 xl:grid-cols-[minmax(0,1fr)_340px]">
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
            className="min-w-0 flex-1 bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted/50"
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
                  aria-label="Tipo"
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
                  aria-label="Etiqueta"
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

      <aside className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          {t("songs.preview")} · {slides.length}
        </h3>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
          {slides.map((slide) => (
            <div key={slide.id} className="overflow-hidden rounded-lg border border-border">
              <SlideRenderer slide={slide} />
              <p className="bg-surface-2 px-2 py-1 text-[11px] text-muted">{slide.label}</p>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
