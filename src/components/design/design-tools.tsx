"use client";

import { BookmarkPlus, FileUp, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { AnnouncementSlide } from "@/lib/db/types";
import { IMPORT_ACCEPT, importDesignFiles, type ImportProgress } from "@/lib/design/canva-import";
import { deleteTemplate, saveTemplate, useTemplates } from "@/lib/design/store";
import { DESIGN_TEMPLATES, designTemplateSlide, slideFromDesign } from "@/lib/design/templates";
import type { Design } from "@/lib/design/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { BaseBackground, Background, Slide } from "@/lib/live/types";
import { cn } from "@/lib/utils";

const asSlide = (s: AnnouncementSlide, id: string): Slide => ({ id, kind: "announcement", lines: [], layout: "text", background: s.background, design: s.design });

/** Secciones "Diseños libres" y "Mis plantillas" dentro de la ventana de plantillas. */
export function DesignTemplateSections({ workspaceId, onAdd, close }: { workspaceId: string; onAdd: (s: AnnouncementSlide) => void; close: () => void }) {
  const { t } = useI18n();
  const live = useLive();
  const saved = useTemplates(workspaceId, "announcement");
  const tt = (k: string) => t(k as MessageKey);
  const builtIn = useMemo(
    () => DESIGN_TEMPLATES.map((tpl) => ({ tpl, slide: designTemplateSlide(tpl, (k) => t(k as MessageKey)) })),
    [t],
  );
  return (
    <div data-testid="design-templates">
      {saved?.length ? (
        <>
          <h3 className="label-tech mb-2">{t("design.myTemplates")}</h3>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {saved.map((rec) => {
              const s = slideFromDesign(rec.data.elements ?? [], (rec.data.background as BaseBackground | null) ?? null);
              return (
                <div key={rec.id} className="group relative">
                  <button
                    type="button"
                    className="block w-full text-left"
                    onClick={() => {
                      onAdd(slideFromDesign(rec.data.elements ?? [], (rec.data.background as BaseBackground | null) ?? null));
                      close();
                    }}
                    data-my-template={rec.id}
                  >
                    <span className="block overflow-hidden rounded-lg ring-1 ring-white/10 transition group-hover:-translate-y-0.5 group-hover:ring-accent">
                      <SlideRenderer slide={asSlide(s, `mine:${rec.id}`)} brand={live.state.brand} stillBackground />
                    </span>
                    <span className="mt-1 block truncate text-[12px] text-muted group-hover:text-fg">{rec.name}</span>
                  </button>
                  <button
                    type="button"
                    className="absolute right-1.5 top-1.5 rounded-md bg-black/60 p-1 text-white/80 opacity-0 transition hover:text-live group-hover:opacity-100"
                    aria-label={t("common.delete")}
                    title={t("common.delete")}
                    onClick={() => void deleteTemplate(rec.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
      <h3 className="label-tech mb-2">{t("design.freeTemplates")}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {builtIn.map(({ tpl, slide }) => (
          <button
            key={tpl.id}
            type="button"
            className="group text-left"
            onClick={() => {
              onAdd(designTemplateSlide(tpl, tt));
              close();
            }}
            data-design-template={tpl.id}
          >
            <span className="block overflow-hidden rounded-lg ring-1 ring-white/10 transition group-hover:-translate-y-0.5 group-hover:ring-accent">
              <SlideRenderer slide={asSlide(slide, `dt:${tpl.id}`)} brand={live.state.brand} stillBackground />
            </span>
            <span className="mt-1 block text-[12px] text-muted group-hover:text-fg">{t(`dt.${tpl.id}.name` as MessageKey)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Guarda el diseño actual (con su fondo) como plantilla de la iglesia. */
export function SaveTemplateButton({ workspaceId, design, background, defaultName }: { workspaceId: string; design: Design; background: Background | null; defaultName: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setName(defaultName);
          setOpen(true);
        }}
        disabled={!design.length}
        data-testid="save-template"
      >
        <BookmarkPlus /> {t("design.saveTemplate")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t("design.saveTemplate")} description={t("design.saveTemplateBody")}>
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await saveTemplate(workspaceId, "announcement", name, { elements: design, background: background && background.kind !== "layers" ? background : null });
              setOpen(false);
              toast(t("design.templateSaved"));
            }}
          >
            <Input autoFocus aria-label={t("media.name")} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} data-testid="template-name" />
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              {t("lt.save")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** "Importar de Canva": PNG/JPG, PDF (una diapositiva por página) o MP4 exportados. */
export function CanvaImportButton({ workspaceId, onAdd, className }: { workspaceId: string; onAdd: (slides: AnnouncementSlide[]) => void; className?: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [over, setOver] = useState(false);

  const run = async (files: File[]) => {
    if (!files.length) return;
    setProgress({ done: 0, total: files.length, file: files[0].name });
    const { slides, failed } = await importDesignFiles(workspaceId, files, setProgress);
    setProgress(null);
    if (slides.length) {
      onAdd(slides);
      setOpen(false);
      toast(t("canva.imported", { n: slides.length }));
    }
    if (failed.length) toast(t("canva.failed", { files: failed.join(", ") }));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex aspect-video w-44 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-[#00C4CC]/60 bg-[#00C4CC]/5 text-[12px] text-[#00C4CC] hover:border-[#00C4CC] hover:bg-[#00C4CC]/10",
          className,
        )}
        data-testid="canva-import"
      >
        <FileUp className="size-5" /> {t("canva.button")}
      </button>
      <Dialog open={open} onOpenChange={(v) => !progress && setOpen(v)}>
        <DialogContent title={t("canva.title")} description={t("canva.body")} className="max-w-xl">
          <ol className="mb-4 list-decimal space-y-1 pl-5 text-[13px] text-muted">
            <li>{t("canva.step1")}</li>
            <li>{t("canva.step2")}</li>
            <li>{t("canva.step3")}</li>
          </ol>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void run(Array.from(e.dataTransfer.files));
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition",
              over ? "border-accent bg-accent/10" : "border-border",
            )}
          >
            {progress ? (
              <div className="w-full" data-testid="canva-progress">
                <p className="text-sm">{t("canva.importing", { done: progress.done, total: progress.total })}</p>
                <p className="mt-1 truncate text-[12px] text-muted">{progress.file}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
                </div>
              </div>
            ) : (
              <>
                <FileUp className="size-8 text-muted" />
                <p className="text-sm">{t("canva.drop")}</p>
                <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()}>
                  {t("canva.choose")}
                </Button>
                <p className="text-[11px] text-muted">{t("canva.formats")}</p>
              </>
            )}
            <input
              ref={fileRef}
              type="file"
              multiple
              hidden
              accept={IMPORT_ACCEPT}
              data-testid="canva-file"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void run(files);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
