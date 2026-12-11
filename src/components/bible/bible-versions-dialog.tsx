"use client";

import { AlertTriangle, BookPlus, Check, FileUp, Loader2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { bookName, type Locale } from "@/lib/bible/books";
import { forgetBible } from "@/lib/bible/data";
import { importedVersionId, renameImportedBible, saveImportedBible, useImportedBibles, type ImportedBibleMeta } from "@/lib/bible/imported";
import { BIBLE_ACCEPT, BibleImportError, missingBooks, parseBibleFile, type ParsedBible } from "@/lib/bible/importers";
import type { MediaRecord } from "@/lib/db/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { deleteMedia } from "@/lib/media/store";
import { PLANS, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const FORMAT_LABEL: Record<string, string> = {
  zefania: "Zefania XML",
  osis: "OSIS XML",
  usfm: "USFM",
  usx: "USX",
  opensong: "OpenSong XML",
  beblia: "XML (libro, capítulo, versículo)",
  json: "JSON",
  csv: "CSV",
};

export function BibleVersionsDialog({
  open,
  onOpenChange,
  workspaceId,
  plan,
  canEdit,
  onImported,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workspaceId: string;
  plan: PlanId;
  canEdit: boolean;
  onImported: (versionId: string) => void;
  onDeleted: (versionId: string) => void;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const list = useImportedBibles(workspaceId) ?? [];
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedBible | null>(null);
  const [form, setForm] = useState({ name: "", abbreviation: "", lang: "es" as Locale, license: "" });
  const [rights, setRights] = useState(false);

  const reset = () => {
    setParsed(null);
    setError(null);
    setRights(false);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      // Cede un cuadro para que se vea el indicador antes de analizar archivos grandes.
      await new Promise((r) => setTimeout(r, 16));
      const result = parseBibleFile(new Uint8Array(await file.arrayBuffer()), file.name);
      setParsed(result);
      setForm({ name: result.name, abbreviation: result.abbreviation, lang: result.lang, license: result.license });
      setRights(false);
    } catch (e) {
      const code = e instanceof BibleImportError ? e.code : "unknown";
      setError(t(`bibleImport.error.${code}` as MessageKey));
      setParsed(null);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!parsed) return;
    setBusy(true);
    try {
      const record = await saveImportedBible(
        workspaceId,
        { ...form, format: parsed.format, books: parsed.books, verseCount: parsed.verseCount },
        PLANS[plan].storageMb,
      );
      toast(t("bibleImport.saved", { name: record.name }));
      reset();
      onImported(importedVersionId(record.id));
    } catch (e) {
      setError((e as Error).message === "QUOTA" ? t("bibleImport.error.quota") : t("bibleImport.error.save"));
    } finally {
      setBusy(false);
    }
  };

  const missing = parsed ? missingBooks(parsed.books) : [];
  const present = 66 - missing.length;
  const duplicate = parsed ? list.some((r) => (r.meta?.abbreviation as string | undefined)?.toLowerCase() === form.abbreviation.trim().toLowerCase()) : false;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent title={t("bibleImport.title")} description={t("bibleImport.description")} className="w-[min(96vw,720px)] max-h-[92vh] overflow-y-auto">
        {canEdit && !parsed ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void onFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-7 text-center text-sm text-muted transition-colors hover:border-accent hover:text-fg",
              drag ? "border-accent bg-accent/10 text-fg" : "border-border bg-surface-2/50",
            )}
          >
            {busy ? <Loader2 className="size-6 animate-spin" /> : <FileUp className="size-6" />}
            <span className="font-medium text-fg">{t("import.drop")}</span>
            <span className="max-w-[60ch] text-xs">{t("bibleImport.formats")}</span>
            <input
              type="file"
              accept={BIBLE_ACCEPT}
              aria-label={t("bibleImport.pick")}
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        ) : null}

        {parsed ? (
          <div className="space-y-4" data-testid="bible-preview">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-accent/15 px-2.5 py-1 text-accent">{FORMAT_LABEL[parsed.format]}</span>
              <span className="rounded-full bg-surface-2 px-2.5 py-1" data-testid="bible-books">
                {t("bibleImport.books", { count: present })}
              </span>
              <span className="rounded-full bg-surface-2 px-2.5 py-1" data-testid="bible-verses">
                {t("bibleImport.verses", { count: parsed.verseCount.toLocaleString(locale) })}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <div>
                <Label htmlFor="bi-name">{t("bibleImport.name")}</Label>
                <Input id="bi-name" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="bi-abbr">{t("bibleImport.abbreviation")}</Label>
                <Input id="bi-abbr" value={form.abbreviation} maxLength={12} onChange={(e) => setForm({ ...form, abbreviation: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="bi-license">{t("bibleImport.license")}</Label>
                <Input id="bi-license" value={form.license} maxLength={200} placeholder={t("bibleImport.licensePlaceholder")} onChange={(e) => setForm({ ...form, license: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="bi-lang">{t("bibleImport.lang")}</Label>
                <Select id="bi-lang" value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value as Locale })}>
                  <option value="es">Español</option>
                  <option value="en">English</option>
                  <option value="pt">Português</option>
                </Select>
              </div>
            </div>
            {duplicate ? <p className="text-xs text-amber-300">{t("bibleImport.duplicate")}</p> : null}
            {missing.length ? (
              <details className="rounded-lg border border-border bg-surface-2/50 px-3 py-2 text-sm">
                <summary className="cursor-pointer text-muted" data-testid="bible-missing">
                  {t("bibleImport.missing", { count: missing.length })}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-muted">{missing.map((i) => bookName(i, locale)).join(", ")}</p>
              </details>
            ) : (
              <p className="flex items-center gap-1.5 text-sm text-emerald-300">
                <Check className="size-4" /> {t("bibleImport.complete")}
              </p>
            )}
            {parsed.skippedBooks.length ? (
              <p className="text-xs text-muted">{t("bibleImport.skipped", { books: parsed.skippedBooks.join(", ") })}</p>
            ) : null}
            <label className="flex items-start gap-2.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-sm">
              <input type="checkbox" className="mt-1 accent-[var(--color-accent)]" checked={rights} onChange={(e) => setRights(e.target.checked)} />
              <span>{t("bibleImport.rights")}</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={reset}>
                {t("common.cancel")}
              </Button>
              <Button variant="primary" disabled={busy || !rights || !form.name.trim() || !form.abbreviation.trim()} onClick={() => void save()}>
                {busy ? <Loader2 className="animate-spin" /> : <BookPlus />}
                {t("bibleImport.save")}
              </Button>
            </div>
          </div>
        ) : null}

        <section className="mt-6">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{t("bibleImport.yours")}</h3>
          {list.length === 0 ? <p className="text-sm text-muted">{t("bibleImport.none")}</p> : null}
          <ul className="divide-y divide-border rounded-lg border border-border">
            {list.map((r) => (
              <ImportedRow
                key={r.id}
                record={r}
                canEdit={canEdit}
                onDelete={async () => {
                  await deleteMedia(r.id);
                  forgetBible(importedVersionId(r.id));
                  onDeleted(importedVersionId(r.id));
                  toast(t("bibleImport.deleted", { name: r.name }));
                }}
              />
            ))}
          </ul>
          {plan === "free" ? <p className="mt-2 text-xs text-muted">{t("bibleImport.freeNote")}</p> : null}
        </section>
      </DialogContent>
    </Dialog>
  );
}

function ImportedRow({ record, canEdit, onDelete }: { record: MediaRecord; canEdit: boolean; onDelete: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const meta = (record.meta ?? {}) as Partial<ImportedBibleMeta>;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(record.name);
  const [abbr, setAbbr] = useState(meta.abbreviation ?? "");
  const [confirm, setConfirm] = useState(false);

  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2.5" data-testid="imported-bible">
      {editing ? (
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await renameImportedBible(record.id, name, abbr);
            forgetBible(importedVersionId(record.id));
            setEditing(false);
          }}
        >
          <Input aria-label={t("bibleImport.name")} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-8 min-w-40 flex-1" autoFocus />
          <Input aria-label={t("bibleImport.abbreviation")} value={abbr} maxLength={12} onChange={(e) => setAbbr(e.target.value)} className="h-8 w-24" />
          <Button size="sm" variant="primary" type="submit">
            <Check /> {t("common.save")}
          </Button>
        </form>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <span className="mr-2 rounded bg-accent/15 px-1.5 py-0.5 text-xs text-accent">{meta.abbreviation}</span>
            {record.name}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {t("bibleImport.books", { count: meta.books ?? 0 })} · {t("bibleImport.verses", { count: (meta.verses ?? 0).toLocaleString(locale) })}
            {meta.license ? ` · ${meta.license}` : ""}
            {record.uploaded ? ` · ${t("bibleImport.inCloud")}` : ""}
          </p>
        </div>
      )}
      {canEdit && !editing ? (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-label={t("bibleImport.rename")} onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <Button
            size="sm"
            variant={confirm ? "danger" : "ghost"}
            aria-label={t("bibleImport.delete")}
            onClick={() => (confirm ? void onDelete() : setConfirm(true))}
            onBlur={() => setConfirm(false)}
          >
            <Trash2 /> {confirm ? t("bibleImport.confirmDelete") : null}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
