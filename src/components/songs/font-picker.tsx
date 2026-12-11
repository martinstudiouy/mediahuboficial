"use client";

import { Search, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  ensureFont,
  fontCss,
  previewFont,
  recentFonts,
  rememberRecent,
  searchFonts,
  useFontCatalog,
  useFontFavorites,
  type CatalogFont,
  type FontCategory,
} from "@/lib/fonts/google";
import { cn } from "@/lib/utils";

const CATS: Array<FontCategory | "all" | "favs"> = ["all", "favs", "sans", "serif", "display", "handwriting", "mono"];
const PAGE = 60;

/** Fila que pide la vista previa de su tipografía recién cuando aparece en pantalla. */
function FontRow({ font, selected, fav, onPick, onFav }: { font: CatalogFont; selected: boolean; fav: boolean; onPick: () => void; onFav: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        previewFont(font.family, font.weights);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [font]);
  return (
    <li ref={ref} className={cn("group flex items-center gap-2 rounded-lg px-2 py-1.5", selected ? "bg-accent/20 ring-1 ring-accent/60" : "hover:bg-surface-2")}>
      <button type="button" role="option" aria-selected={selected} onClick={onPick} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[20px] leading-tight" style={{ fontFamily: fontCss(font.family, font.category) }}>
          {font.family}
        </span>
        <span className="label-tech">{t(`fonts.cat.${font.category}` as MessageKey)} · {font.weights.length}</span>
      </button>
      <button
        type="button"
        onClick={onFav}
        aria-label={fav ? t("fonts.unfav", { name: font.family }) : t("fonts.fav", { name: font.family })}
        aria-pressed={fav}
        className={cn("press rounded-full p-1.5", fav ? "text-orange" : "text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-fg")}
      >
        <Star className={cn("size-4", fav && "fill-current")} />
      </button>
    </li>
  );
}

/** Selector con el catálogo completo de Google Fonts: búsqueda, categorías, favoritas y recientes. */
export function FontPicker({ value, onChange, label }: { value: string | undefined; onChange: (family: string | undefined) => void; label: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const catalog = useFontCatalog();
  const [favs, toggleFav] = useFontFavorites();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<(typeof CATS)[number]>("all");
  const [limit, setLimit] = useState(PAGE);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    void ensureFont(value);
  }, [value]);

  const results = useMemo(() => {
    if (!catalog) return [];
    if (cat === "favs") return searchFonts(catalog.filter((f) => favs.includes(f.family)), q);
    return searchFonts(catalog, q, cat);
  }, [catalog, q, cat, favs]);

  const pick = (family: string | undefined) => {
    if (family) {
      rememberRecent(family);
      void ensureFont(family);
    }
    onChange(family);
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setRecent(recentFonts());
          setLimit(PAGE);
        }
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        className="press flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border bg-bg px-3 text-left text-[14px] hover:border-accent/60"
      >
        <span className="truncate" style={value ? { fontFamily: fontCss(value) } : undefined}>
          {value ?? t("fonts.inherit")}
        </span>
        <Search className="size-3.5 shrink-0 text-muted" />
      </button>
      <DialogContent title={t("fonts.title")} description={t("fonts.desc", { n: catalog?.length ?? "…" })} className="w-[min(94vw,640px)]">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(PAGE);
              }}
              placeholder={t("fonts.search")}
              aria-label={t("fonts.search")}
              className="h-10 w-full rounded-full border border-border bg-bg pl-9 pr-3 text-sm focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("fonts.category")}>
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cat === c}
                onClick={() => {
                  setCat(c);
                  setLimit(PAGE);
                }}
                className={cn("press rounded-full px-3 py-1 text-[12px]", cat === c ? "bg-accent text-white" : "bg-surface-2 text-muted hover:text-fg")}
              >
                {t(`fonts.cat.${c}` as MessageKey)}
              </button>
            ))}
          </div>
          {recent.length && !q && cat === "all" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="label-tech">{t("fonts.recent")}</span>
              {recent.map((f) => (
                <button key={f} type="button" onClick={() => pick(f)} className="press rounded-full border border-border px-2.5 py-0.5 text-[12px] hover:border-accent" style={{ fontFamily: fontCss(f) }}>
                  {f}
                </button>
              ))}
            </div>
          ) : null}
          <ul role="listbox" aria-label={t("fonts.title")} className="max-h-[52vh] space-y-0.5 overflow-y-auto pr-1">
            <li>
              <button type="button" role="option" aria-selected={!value} onClick={() => pick(undefined)} className={cn("w-full rounded-lg px-2 py-2 text-left text-sm", !value ? "bg-accent/20" : "hover:bg-surface-2")}>
                {t("fonts.inherit")}
              </button>
            </li>
            {catalog === null ? <li className="p-4 text-center text-sm text-muted">{t("common.loading")}</li> : null}
            {catalog && results.length === 0 ? <li className="p-4 text-center text-sm text-muted">{cat === "favs" ? t("fonts.noFavs") : t("fonts.none")}</li> : null}
            {results.slice(0, limit).map((f) => (
              <FontRow key={f.family} font={f} selected={value === f.family} fav={favs.includes(f.family)} onPick={() => pick(f.family)} onFav={() => toggleFav(f.family)} />
            ))}
            {results.length > limit ? (
              <li>
                <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="w-full rounded-lg py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg">
                  {t("fonts.more", { n: results.length - limit })}
                </button>
              </li>
            ) : null}
          </ul>
          <p className="text-[11px] text-muted">{t("fonts.offline")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
