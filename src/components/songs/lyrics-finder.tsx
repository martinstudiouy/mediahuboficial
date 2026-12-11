"use client";

import { ClipboardPaste, ExternalLink, Globe, Loader2, Plus, Search, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { importSongSelectText } from "@/lib/songs/import";
import { cn } from "@/lib/utils";

export interface FoundLyrics {
  title?: string;
  author?: string;
  ccli?: string;
  text: string;
}

interface Result {
  id: string;
  title: string;
  artist: string;
  album: string;
  lyrics: string;
}

/** Abre una página al costado (los sitios de letras no se dejan incrustar). */
function openBeside(url: string) {
  const w = Math.round(window.screen.availWidth * 0.45);
  const h = window.screen.availHeight;
  window.open(url, "mediahub-browser", `popup,width=${w},height=${h},left=${window.screen.availWidth - w},top=0`);
}

/** Si el texto copiado es de SongSelect, trae título, autor y número CCLI. */
export function fromClipboardText(text: string): FoundLyrics {
  if (/CCLI Song #\s*\d+/.test(text)) {
    const p = importSongSelectText(text);
    const body = text.replace(/\r\n?/g, "\n").split(/^CCLI Song #/m)[0].trim();
    const lines = body.split("\n");
    // La primera línea es el título: no va en la letra.
    if (p.title && lines[0]?.trim() === p.title) lines.splice(0, 1);
    return { title: p.title, author: p.author, ccli: p.ccli, text: lines.join("\n").trim() };
  }
  return { text: text.trim() };
}

/**
 * Buscador de letras: base abierta LRCLIB (por el servidor, con límite de
 * consultas) y accesos a SongSelect y a la web en una ventana al costado.
 * Nada se copia solo: el operador elige qué agregar a la biblioteca.
 */
export function LyricsFinder({
  open,
  onOpenChange,
  license,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  license: string;
  onAdd: (found: FoundLyrics) => void;
}) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<Result | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const search = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/lyrics/search?q=${encodeURIComponent(q.trim())}`);
      if (res.status === 429) throw new Error("rate");
      if (!res.ok) throw new Error("upstream");
      const data = (await res.json()) as { results: Result[] };
      setResults(data.results);
      setSel(data.results[0] ?? null);
    } catch (e) {
      setError(e instanceof Error && e.message === "rate" ? t("finder.rate") : t("finder.offline"));
      setResults([]);
    } finally {
      setBusy(false);
    }
  };

  /** Texto elegido dentro de la vista previa, o la letra completa. */
  const pickedText = () => {
    const s = window.getSelection();
    if (s && !s.isCollapsed && previewRef.current?.contains(s.anchorNode)) return s.toString();
    return sel?.lyrics ?? "";
  };

  const fromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return setError(t("finder.clipEmpty"));
      onAdd(fromClipboardText(text));
    } catch {
      setError(t("finder.clipDenied"));
    }
  };

  const enc = encodeURIComponent(q.trim());
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t("finder.title")} description={t("finder.desc")} className="w-[min(96vw,900px)]">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("finder.placeholder")}
              aria-label={t("finder.placeholder")}
              className="h-10 w-full rounded-full border border-border bg-bg pl-9 pr-3 text-sm focus:border-accent focus:outline-none"
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy || q.trim().length < 2}>
            {busy ? <Loader2 className="animate-spin" /> : <Search />} {t("finder.search")}
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="label-tech mr-1">{t("finder.also")}</span>
          <button type="button" className="press flex items-center gap-1 rounded-full border border-border px-2.5 py-1 hover:border-accent" onClick={() => openBeside(`https://songselect.ccli.com/search/results?search=${enc}`)}>
            <ExternalLink className="size-3.5" /> SongSelect (CCLI)
          </button>
          <button type="button" className="press flex items-center gap-1 rounded-full border border-border px-2.5 py-1 hover:border-accent" onClick={() => openBeside(`https://www.google.com/search?q=${enc}+${encodeURIComponent(t("finder.lyricsWord"))}`)}>
            <Globe className="size-3.5" /> {t("finder.web")}
          </button>
          <button type="button" className="press ml-auto flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 hover:bg-accent/20" onClick={() => void fromClipboard()}>
            <ClipboardPaste className="size-3.5" /> {t("finder.paste")}
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-muted">{t("finder.besideHint")}</p>

        {error ? (
          <p className="mt-3 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[13px]" role="status">
            {error}
          </p>
        ) : null}

        {results ? (
          <div className="mt-3 grid gap-3 md:grid-cols-[260px_minmax(0,1fr)]">
            <ul className="max-h-[48vh] space-y-0.5 overflow-y-auto rounded-xl border border-border p-1" aria-label={t("finder.results")}>
              {results.length === 0 ? <li className="p-3 text-center text-sm text-muted">{t("finder.none")}</li> : null}
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={sel?.id === r.id}
                    onClick={() => setSel(r)}
                    className={cn("w-full rounded-lg px-2 py-1.5 text-left", sel?.id === r.id ? "bg-accent/20" : "hover:bg-surface-2")}
                  >
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    <span className="block truncate text-[11px] text-muted">{[r.artist, r.album].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex min-h-0 flex-col rounded-xl border border-border bg-bg">
              <div
                ref={previewRef}
                className="max-h-[42vh] flex-1 select-text overflow-y-auto whitespace-pre-line p-3 text-[13px] leading-relaxed"
                aria-label={t("finder.preview")}
                role="region"
              >
                {sel ? sel.lyrics : <span className="text-muted">{t("finder.pick")}</span>}
              </div>
              {sel ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-2">
                  <span className="text-[11px] text-muted">{t("finder.selectHint")}</span>
                  <Button variant="primary" size="sm" onClick={() => onAdd({ title: sel.title, author: sel.artist, text: pickedText() })}>
                    <Plus /> {t("finder.add")}
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
          <ShieldCheck className="mt-px size-3.5 shrink-0" />
          <span>
            {license ? t("finder.licenseOn", { n: license }) : t("finder.licenseOff")} {t("finder.responsibility")}
          </span>
        </p>
      </DialogContent>
    </Dialog>
  );
}
