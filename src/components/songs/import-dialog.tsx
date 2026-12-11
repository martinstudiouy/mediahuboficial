"use client";

import { AlertTriangle, Check, Download, FileUp, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { insertRecord, newSong } from "@/lib/db/repo";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { canAdd, type PlanId } from "@/lib/plans";
import { importPlainText } from "@/lib/songs/import";
import { ACCEPT, importFiles, type ImportEntry } from "@/lib/songs/importers";
import type { ParsedSong } from "@/lib/songs/parse";
import { cn } from "@/lib/utils";

interface Row {
  key: string;
  file: string;
  format?: string;
  song: ParsedSong;
  warnings: string[];
  on: boolean;
}

export function ImportDialog({
  open,
  onOpenChange,
  workspaceId,
  plan,
  songCount,
  onImported,
  initial,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workspaceId: string;
  plan: PlanId;
  songCount: number;
  onImported: (firstId: string | null, count: number) => void;
  /** Texto y datos para precargar (por ejemplo desde el buscador de letras). */
  initial?: { title?: string; text?: string; author?: string; ccli?: string } | null;
}) {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<"paste" | "file">("paste");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [ccli, setCcli] = useState(initial?.ccli ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [errors, setErrors] = useState<ImportEntry[]>([]);
  const [limitHit, setLimitHit] = useState(false);
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const save = async (parsed: ParsedSong[]) => {
    let count = songCount;
    let first: string | null = null;
    let saved = 0;
    for (const p of parsed) {
      if (!canAdd(plan, "songs", count)) {
        setLimitHit(true);
        break;
      }
      const song = newSong(workspaceId, { ...p });
      await insertRecord("songs", song);
      first ??= song.id;
      count++;
      saved++;
    }
    return { first, saved };
  };

  const reset = () => {
    setTitle("");
    setAuthor("");
    setCcli("");
    setText("");
    setRows([]);
    setErrors([]);
    setLimitHit(false);
    setPreview(null);
  };

  const onPaste = async () => {
    setBusy(true);
    // El texto pegado también puede venir en ChordPro, SongSelect u otro formato de texto.
    const [entry] = await importFiles([{ name: "", bytes: new TextEncoder().encode(text) }], locale);
    const parsed = entry?.songs[0] ?? importPlainText(text, title, locale);
    if (title.trim()) parsed.title = title.trim();
    if (author.trim()) parsed.author = author.trim();
    if (ccli.trim()) parsed.ccli = ccli.replace(/\D/g, "");
    const { first, saved } = await save([parsed]);
    setBusy(false);
    if (saved > 0) {
      onImported(first, saved);
      reset();
      onOpenChange(false);
    }
  };

  const onFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setLimitHit(false);
    const input = await Promise.all(Array.from(files).map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    const entries = await importFiles(input, locale);
    const next: Row[] = [];
    entries.forEach((e, i) =>
      e.songs.forEach((song, j) => next.push({ key: `${i}:${j}:${e.file}`, file: e.file, format: e.format, song, warnings: e.warnings, on: song.sections.length > 0 })),
    );
    setRows((r) => [...r, ...next]);
    setErrors((er) => [...er, ...entries.filter((e) => e.error)]);
    setBusy(false);
  };

  const selected = rows.filter((r) => r.on);
  const importSelected = async () => {
    setBusy(true);
    const { first, saved } = await save(selected.map((r) => r.song));
    setBusy(false);
    if (saved > 0) onImported(first, saved);
    if (saved === selected.length) {
      reset();
      onOpenChange(false);
    } else {
      setRows((rs) => rs.filter((r) => !r.on || selected.indexOf(r) >= saved));
    }
  };

  const errorText = (e: ImportEntry) => t(`import.err.${e.error}` as MessageKey);
  const downloadReport = () => {
    const lines = [
      `${t("import.reportTitle")} · ${new Date().toLocaleString(locale)}`,
      "",
      `${t("import.ok")}: ${rows.length}`,
      ...rows.map((r) => `  ✓ ${r.song.title} — ${r.file} (${r.format ? t(`import.fmt.${r.format}` as MessageKey) : "?"})${r.warnings.length ? ` · ${r.warnings.map((w) => t(`import.warn.${w}` as MessageKey)).join(" · ")}` : ""}`),
      "",
      `${t("import.failed")}: ${errors.length}`,
      ...errors.map((e) => `  ✗ ${e.file}: ${errorText(e)}`),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "informe-importacion.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const previewRow = rows.find((r) => r.key === preview);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent title={t("songs.import")} className="w-[min(96vw,760px)]">
        <div className="mb-4 flex gap-1 rounded-full bg-surface-2 p-1" role="tablist">
          {(["paste", "file"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn("press flex-1 rounded-full py-1.5 text-sm", mode === m ? "bg-accent text-white shadow" : "text-muted")}
            >
              {m === "paste" ? t("songs.importPaste") : t("songs.importFile")}
            </button>
          ))}
        </div>

        {mode === "paste" ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[2fr_1.4fr_1fr]">
              <div>
                <Label htmlFor="imp-title">{t("songs.fieldTitle")}</Label>
                <Input id="imp-title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="imp-author">{t("songs.fieldAuthor")}</Label>
                <Input id="imp-author" value={author} onChange={(e) => setAuthor(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="imp-ccli">{t("songs.fieldCcli")}</Label>
                <Input id="imp-ccli" value={ccli} inputMode="numeric" onChange={(e) => setCcli(e.target.value)} />
              </div>
            </div>
            <div>
              <Label htmlFor="imp-text">{t("songs.importPaste")}</Label>
              <Textarea id="imp-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-64 font-mono text-[13px]" placeholder={"Verso 1\n…\n\nCoro\n…"} />
              <p className="mt-1.5 text-xs text-muted">{t("songs.importPasteHint")}</p>
            </div>
            {limitHit ? <UpgradeNotice kind="songs" plan={plan} /> : null}
            <div className="flex justify-end">
              <Button variant="primary" disabled={busy || !text.trim()} onClick={() => void onPaste()}>
                {busy ? <Loader2 className="animate-spin" /> : null}
                {t("common.import")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                void onFiles(Array.from(e.dataTransfer.files));
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-7 text-center text-sm text-muted transition-colors hover:border-accent hover:text-fg",
                drag ? "border-accent bg-accent/10 text-fg" : "border-border bg-surface-2/50",
              )}
            >
              {busy ? <Loader2 className="size-6 animate-spin" /> : <FileUp className="size-6" />}
              <span className="font-medium text-fg">{t("import.drop")}</span>
              <span className="max-w-[56ch] text-xs">{t("songs.importFileHint")}</span>
              <input
                type="file"
                multiple
                accept={ACCEPT}
                aria-label={t("import.pick")}
                className="sr-only"
                onChange={(e) => {
                  void onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            {rows.length ? (
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px]">
                <div className="rounded-xl border border-border">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <span className="label-tech">{t("import.preview", { n: rows.length })}</span>
                    <button
                      type="button"
                      className="text-[12px] text-muted hover:text-fg"
                      onClick={() => setRows((rs) => rs.map((r) => ({ ...r, on: !rs.every((x) => x.on) })))}
                    >
                      {rows.every((r) => r.on) ? t("import.none") : t("import.all")}
                    </button>
                  </div>
                  <ul className="max-h-72 overflow-y-auto p-1" aria-label={t("import.previewList")}>
                    {rows.map((r) => (
                      <li
                        key={r.key}
                        className={cn("flex items-start gap-2 rounded-lg px-2 py-1.5", preview === r.key ? "bg-accent/15" : "hover:bg-surface-2")}
                        onMouseEnter={() => setPreview(r.key)}
                      >
                        <input
                          type="checkbox"
                          checked={r.on}
                          onChange={(e) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, on: e.target.checked } : x)))}
                          aria-label={t("import.include", { name: r.song.title })}
                          className="mt-1 accent-[var(--accent)]"
                        />
                        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setPreview(r.key)}>
                          <span className="block truncate text-sm font-medium">{r.song.title || t("common.untitled")}</span>
                          <span className="block truncate text-[11px] text-muted">
                            {r.format ? <span className="mr-1 rounded-full bg-surface-2 px-1.5 py-px text-fg/80">{t(`import.fmt.${r.format}` as MessageKey)}</span> : null}
                            {t("import.sections", { n: r.song.sections.length })}
                            {r.song.author ? ` · ${r.song.author}` : ""}
                            {r.song.ccli ? ` · CCLI ${r.song.ccli}` : ""}
                          </span>
                          {r.warnings.map((w) => (
                            <span key={w} className="mt-0.5 flex items-center gap-1 text-[11px] text-warn">
                              <AlertTriangle className="size-3" /> {t(`import.warn.${w}` as MessageKey)}
                            </span>
                          ))}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="max-h-[22rem] overflow-y-auto rounded-xl border border-border bg-bg p-3 text-[12px]" aria-live="polite">
                  {previewRow ? (
                    <>
                      <p className="mb-2 font-semibold">{previewRow.song.title}</p>
                      {previewRow.song.style?.font ? <p className="mb-2 text-muted">{t("import.detectedFont", { font: previewRow.song.style.font })}</p> : null}
                      {previewRow.song.sections.map((s) => (
                        <div key={s.id} className="mb-2">
                          <p className="label-tech">{s.label}</p>
                          <p className="whitespace-pre-line text-fg/90">{s.text}</p>
                        </div>
                      ))}
                    </>
                  ) : (
                    <p className="text-muted">{t("import.hoverHint")}</p>
                  )}
                </div>
              </div>
            ) : null}

            {errors.length ? (
              <div className="rounded-xl border border-live/40 bg-live/5 p-3" role="alert">
                <p className="mb-1 flex items-center gap-1.5 text-sm font-medium text-live">
                  <AlertTriangle className="size-4" /> {t("import.errors", { n: errors.length })}
                </p>
                <ul className="max-h-32 space-y-0.5 overflow-y-auto text-[12px]">
                  {errors.map((e, i) => (
                    <li key={`${e.file}${i}`}>
                      <span className="font-medium">{e.file}</span>: {errorText(e)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {limitHit ? <UpgradeNotice kind="songs" plan={plan} /> : null}
            {rows.length || errors.length ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="ghost" size="sm" onClick={downloadReport}>
                  <Download /> {t("import.report")}
                </Button>
                <Button variant="primary" disabled={busy || selected.length === 0} onClick={() => void importSelected()}>
                  {busy ? <Loader2 className="animate-spin" /> : <Check />}
                  {t("import.importN", { n: selected.length })}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
