"use client";

import { FileUp, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { insertRecord, newSong } from "@/lib/db/repo";
import { useI18n } from "@/lib/i18n";
import { canAdd, type PlanId } from "@/lib/plans";
import { importPlainText, importSongFile, ImportError, looksBinary } from "@/lib/songs/import";
import type { ParsedSong } from "@/lib/songs/parse";
import { cn } from "@/lib/utils";

export function ImportDialog({
  open,
  onOpenChange,
  workspaceId,
  plan,
  songCount,
  onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workspaceId: string;
  plan: PlanId;
  songCount: number;
  onImported: (firstId: string | null, count: number) => void;
}) {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<"paste" | "file">("paste");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [limitHit, setLimitHit] = useState(false);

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
    setText("");
    setErrors([]);
    setLimitHit(false);
  };

  const onPaste = async () => {
    setBusy(true);
    const parsed = importPlainText(text, title, locale);
    if (title.trim()) parsed.title = title.trim();
    const { first, saved } = await save([parsed]);
    setBusy(false);
    if (saved > 0) {
      onImported(first, saved);
      reset();
      onOpenChange(false);
    }
  };

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    const parsed: ParsedSong[] = [];
    const errs: string[] = [];
    for (const file of Array.from(files)) {
      const content = await file.text();
      try {
        if (file.name.toLowerCase().endsWith(".pro") && looksBinary(content)) throw new ImportError("pro7");
        parsed.push(importSongFile(file.name, content, locale));
      } catch (e) {
        errs.push(e instanceof ImportError && e.code === "pro7" ? `${file.name}: ${t("songs.importPro7")}` : t("songs.importUnsupported", { name: file.name }));
      }
    }
    const { first, saved } = await save(parsed);
    setErrors(errs);
    setBusy(false);
    if (saved > 0) onImported(first, saved);
    if (errs.length === 0 && saved > 0) onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent title={t("songs.import")} className="w-[min(94vw,640px)]">
        <div className="mb-4 flex gap-1 rounded-lg bg-surface-2 p-1" role="tablist">
          {(["paste", "file"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn("flex-1 rounded-md py-1.5 text-sm", mode === m ? "bg-surface text-fg shadow" : "text-muted")}
            >
              {m === "paste" ? t("songs.importPaste") : t("songs.importFile")}
            </button>
          ))}
        </div>

        {mode === "paste" ? (
          <div className="space-y-3">
            <div>
              <Label htmlFor="imp-title">{t("songs.fieldTitle")}</Label>
              <Input id="imp-title" value={title} onChange={(e) => setTitle(e.target.value)} />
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
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface-2/50 px-6 py-10 text-center text-sm text-muted hover:border-accent hover:text-fg">
              {busy ? <Loader2 className="size-6 animate-spin" /> : <FileUp className="size-6" />}
              <span>{t("songs.importFileHint")}</span>
              <input
                type="file"
                multiple
                accept=".txt,.xml,.pro6,.pro,.usr,.text"
                className="sr-only"
                onChange={(e) => {
                  void onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {limitHit ? <UpgradeNotice kind="songs" plan={plan} /> : null}
            {errors.length > 0 ? (
              <ul className="space-y-1 text-sm text-live">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
