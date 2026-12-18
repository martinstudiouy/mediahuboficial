"use client";

import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Image as ImageIcon,
  Layers,
  ListMusic,
  Loader2,
  Music,
  RefreshCw,
  Search,
  Square,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/brand";
import { LoopCanvas } from "@/components/media/loop-canvas";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { BOOKS, bookName } from "@/lib/bible/books";
import { BrandFonts } from "@/lib/brand/store";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Background, LiveState, RemoteCatalog, RemoteSlides, RemoteTarget } from "@/lib/live/types";
import { useLiveReceiver } from "@/lib/live/use-live-receiver";
import { GALLERY, GALLERY_CATEGORIES, type GalleryCategory } from "@/lib/loops/gallery";
import { createSignedResolver } from "@/lib/media/signed-resolver";
import { MediaResolverProvider, useMediaUrl } from "@/lib/media/store";
import { GRADIENTS, gradientBackground, baseOf } from "@/lib/scene/backgrounds";
import { isCloudConfigured } from "@/lib/supabase/client";
import { cn, normalize } from "@/lib/utils";

type Tab = "service" | "songs" | "bible" | "backgrounds";

/**
 * Control remoto para el celular: ve lo que está al aire, elige cualquier diapositiva del
 * servicio, busca canciones, abre la Biblia y cambia el fondo. La cabina tiene la biblioteca;
 * el celular le pide los datos por el canal en vivo y le manda qué proyectar.
 */
export default function RemotePage() {
  const { t } = useI18n();
  const [ws, setWs] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el parámetro solo se lee en el navegador
    setWs(new URLSearchParams(window.location.search).get("ws"));
    document.title = `Mediahub · ${t("remote.title")}`;
  }, [t]);
  const { state, send, request, cabinAlive: connected } = useLiveReceiver(ws, true);
  const resolver = useMemo(() => (isCloudConfigured && ws ? createSignedResolver(ws) : null), [ws]);

  const [tab, setTab] = useState<Tab>("service");
  const [catalog, setCatalog] = useState<RemoteCatalog | null>(null);
  const [catalogState, setCatalogState] = useState<"loading" | "ok" | "error">("loading");
  const [open, setOpen] = useState<{ target: RemoteTarget; data: RemoteSlides | null; error?: boolean } | null>(null);

  const fetchCatalog = useCallback(() => {
    request<RemoteCatalog>({ kind: "catalog" })
      .then((c) => {
        setCatalog(c);
        setCatalogState("ok");
      })
      .catch(() => setCatalogState("error"));
  }, [request]);
  const loadCatalog = useCallback(() => {
    setCatalogState("loading");
    fetchCatalog();
  }, [fetchCatalog]);

  // Se pide el catálogo al conectar con la cabina.
  useEffect(() => {
    if (connected) fetchCatalog();
  }, [connected, fetchCatalog]);

  const openTarget = useCallback(
    (target: RemoteTarget) => {
      setOpen({ target, data: null });
      request<RemoteSlides | null>({ kind: "slides", target })
        .then((data) => setOpen((o) => (o && o.target === target ? { target, data, error: !data } : o)))
        .catch(() => setOpen((o) => (o && o.target === target ? { target, data: null, error: true } : o)));
    },
    [request],
  );

  const vibrate = () => navigator.vibrate?.(12);
  const act = (fn: () => void) => () => {
    vibrate();
    fn();
  };

  return (
    <MediaResolverProvider resolve={resolver}>
      <div className="dark flex h-dvh flex-col bg-bg text-fg" data-testid="remote">
        <header className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2.5">
          <LogoMark />
          <span className="font-display text-lg leading-none">{t("remote.title")}</span>
          <span className={cn("ml-auto flex items-center gap-1.5 text-[12px] font-medium", connected ? "text-ok" : "text-muted")}>
            <span className={cn("size-2 rounded-full", connected ? "bg-ok" : "bg-muted/50")} />
            {connected ? t("remote.connected") : t("remote.noCabin")}
          </span>
        </header>

        <LivePanel state={state} onPrev={act(() => send({ action: "prev" }))} onNext={act(() => send({ action: "next" }))} send={(c) => { vibrate(); send(c); }} />

        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
          {open ? (
            <SlidesView
              state={state}
              data={open.data}
              error={open.error}
              onBack={() => setOpen(null)}
              onFire={(index) => {
                vibrate();
                send({ action: "fire", target: open.target, index });
              }}
            />
          ) : catalogState !== "ok" || !catalog ? (
            <CatalogStatus status={!connected || catalogState === "error" ? "error" : "loading"} onRetry={loadCatalog} />
          ) : tab === "service" ? (
            <ServiceTab
              catalog={catalog}
              liveKey={state.nav?.key}
              onService={(id) => {
                send({ action: "service", serviceId: id });
                setTimeout(loadCatalog, 600);
              }}
              onOpen={(itemId) => openTarget({ kind: "item", itemId })}
              onRefresh={loadCatalog}
            />
          ) : tab === "songs" ? (
            <SongsTab catalog={catalog} onOpen={(songId) => openTarget({ kind: "song", songId })} />
          ) : tab === "bible" ? (
            <BibleTab catalog={catalog} request={request} onOpen={(reference, versionId) => openTarget({ kind: "scripture", reference, versionId })} />
          ) : (
            <BackgroundsTab
              catalog={catalog}
              current={state.background}
              onPick={(background) => {
                vibrate();
                send({ action: "background", background });
              }}
            />
          )}
        </main>

        <nav className="grid shrink-0 grid-cols-4 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]" role="tablist">
          {(
            [
              ["service", <ListMusic key="i" />, "remote.tabService"],
              ["songs", <Music key="i" />, "remote.tabSongs"],
              ["bible", <BookOpen key="i" />, "remote.tabBible"],
              ["backgrounds", <Layers key="i" />, "remote.tabBackgrounds"],
            ] as const
          ).map(([key, icon, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key && !open}
              onClick={() => {
                setTab(key);
                setOpen(null);
              }}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[11px] transition [&_svg]:size-5",
                tab === key && !open ? "text-accent" : "text-muted",
              )}
              data-testid={`remote-tab-${key}`}
            >
              {icon}
              {t(label)}
            </button>
          ))}
        </nav>
        {!isCloudConfigured ? <p className="shrink-0 px-4 pb-2 text-center text-[11px] text-muted">{t("remote.local")}</p> : null}
      </div>
    </MediaResolverProvider>
  );
}

/** Lo que está al aire, anterior/siguiente y los botones de limpiar. */
function LivePanel({
  state,
  onPrev,
  onNext,
  send,
}: {
  state: LiveState;
  onPrev: () => void;
  onNext: () => void;
  send: (c: { action: "clearText" | "black" | "logo" | "clearAll" } | { action: "background"; background: null }) => void;
}) {
  const { t } = useI18n();
  return (
    <section className="shrink-0 border-b border-border bg-surface/60 px-4 py-3">
      <div className="flex gap-3">
        <div className="w-[46%] shrink-0 overflow-hidden rounded-lg ring-2 ring-select">
          <BrandFonts brand={state.brand} />
          <SlideRenderer
            slide={state.slide}
            brand={state.brand}
            background={state.background}
            blackout={state.blackout}
            logo={state.logo}
            clearText={state.clearText}
            stillBackground
            animate
            transition={state.transition}
            transitionsAdvanced={state.transitionsAdvanced}
            countdown={state.countdown}
            stickers={state.stickers}
            lowerThird={state.lowerThird}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="truncate text-[13px] font-medium" data-testid="remote-nav">
            {state.nav ? `${state.nav.title} · ${state.nav.index + 1}/${state.nav.total}` : t("remote.nothing")}
          </p>
          {state.next ? (
            <p className="line-clamp-2 border-l-2 border-accent pl-2 text-[12px] text-muted">{state.next.lines.join(" / ")}</p>
          ) : null}
          <div className="mt-auto grid grid-cols-2 gap-2">
            <button onClick={onPrev} className="flex h-12 items-center justify-center rounded-xl bg-surface-2 active:bg-surface" aria-label={t("present.prev")}>
              <ChevronLeft className="size-7" />
            </button>
            <button onClick={onNext} className="flex h-12 items-center justify-center rounded-xl bg-accent text-accent-fg active:brightness-90" aria-label={t("present.next")} data-testid="remote-next">
              <ChevronRight className="size-7" />
            </button>
          </div>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-5 gap-1.5">
        {(
          [
            ["clearText", <Eraser key="i" />, t("present.clearText"), state.clearText],
            ["black", <Square key="i" />, t("present.black"), state.blackout],
            ["logo", <ImageIcon key="i" />, t("present.logo"), state.logo],
            ["clearBg", <Layers key="i" />, t("present.clearBg"), false],
            ["clearAll", <X key="i" />, t("present.clearAll"), false],
          ] as const
        ).map(([action, icon, label, active]) => (
          <button
            key={action}
            onClick={() => send(action === "clearBg" ? { action: "background", background: null } : { action })}
            className={cn(
              "flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg border text-[10px] leading-tight [&_svg]:size-4",
              active ? (action === "black" ? "border-live bg-live text-white" : "border-accent bg-accent/20 text-fg") : "border-transparent bg-surface-2 text-fg/85",
            )}
          >
            {icon}
            <span className="truncate px-0.5">{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function CatalogStatus({ status, onRetry }: { status: "loading" | "error"; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-[13px] text-muted" data-testid="remote-status">
      {status === "loading" ? <Loader2 className="size-6 animate-spin" /> : <p className="max-w-[28ch]">{t("remote.cabinOffline")}</p>}
      {status === "error" ? (
        <button onClick={onRetry} className="flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2 text-fg">
          <RefreshCw className="size-4" /> {t("remote.retry")}
        </button>
      ) : null}
    </div>
  );
}

function ServiceTab({
  catalog,
  liveKey,
  onService,
  onOpen,
  onRefresh,
}: {
  catalog: RemoteCatalog;
  liveKey?: string;
  onService: (id: string) => void;
  onOpen: (itemId: string) => void;
  onRefresh: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-2" data-testid="remote-service">
      <div className="flex gap-2">
        <select
          value={catalog.serviceId ?? ""}
          onChange={(e) => onService(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-2 text-[14px] font-semibold"
          aria-label={t("nav.services")}
        >
          {catalog.services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <button onClick={onRefresh} className="grid size-10 place-items-center rounded-lg bg-surface-2 text-muted" aria-label={t("remote.retry")}>
          <RefreshCw className="size-4" />
        </button>
      </div>
      {catalog.items.length === 0 ? <p className="py-6 text-center text-[13px] text-muted">{t("services.noService")}</p> : null}
      {catalog.items.map((item) =>
        item.kind === "header" ? (
          <p key={item.id} className="mt-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
            <span className="size-2 rounded-full" style={{ background: item.color }} />
            {item.title}
          </p>
        ) : (
          <ListRow key={item.id} onClick={() => onOpen(item.id)} live={liveKey === item.id} title={item.title} subtitle={t(`remote.kind.${item.kind}` as MessageKey)} />
        ),
      )}
    </div>
  );
}

function ListRow({ title, subtitle, live, onClick }: { title: string; subtitle?: string; live?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition active:scale-[0.99]",
        live ? "border-[#ff9f0a] bg-[#ff9f0a]/10" : "border-border bg-surface-2/70",
      )}
      data-testid="remote-row"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{title}</span>
        {subtitle ? <span className="block truncate text-[12px] text-muted">{subtitle}</span> : null}
      </span>
      {live ? <span className="size-2 shrink-0 animate-pulse rounded-full bg-[#ff9f0a]" /> : null}
      <ChevronRight className="size-4 shrink-0 text-muted" />
    </button>
  );
}

function SongsTab({ catalog, onOpen }: { catalog: RemoteCatalog; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = normalize(q.trim());
    const all = [...catalog.songs].sort((a, b) => a.title.localeCompare(b.title));
    return n ? all.filter((s) => normalize(`${s.title} ${s.author}`).includes(n)) : all;
  }, [catalog.songs, q]);
  return (
    <div className="flex flex-col gap-2">
      <SearchBox value={q} onChange={setQ} placeholder={t("remote.searchSongs")} />
      {list.length === 0 ? <p className="py-6 text-center text-[13px] text-muted">{t("remote.noSongs")}</p> : null}
      {list.slice(0, 200).map((s) => (
        <ListRow key={s.id} title={s.title} subtitle={s.author} onClick={() => onOpen(s.id)} />
      ))}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder, onEnter }: { value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void }) {
  return (
    <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
      <Search className="size-4 text-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        enterKeyHint={onEnter ? "go" : "search"}
      />
    </label>
  );
}

function BibleTab({
  catalog,
  request,
  onOpen,
}: {
  catalog: RemoteCatalog;
  request: ReturnType<typeof useLiveReceiver>["request"];
  onOpen: (reference: string, versionId: string) => void;
}) {
  const { t, locale } = useI18n();
  const [version, setVersion] = useState(catalog.bibleVersion);
  const [shape, setShape] = useState<number[][] | null>(null);
  const [book, setBook] = useState<number | null>(null);
  const [ref, setRef] = useState("");

  useEffect(() => {
    let cancelled = false;
    request<number[][]>({ kind: "bible", versionId: version })
      .then((s) => !cancelled && setShape(s))
      .catch(() => !cancelled && setShape([]));
    return () => {
      cancelled = true;
    };
  }, [version, request]);

  const lang = locale === "en" || locale === "pt" ? locale : "es";
  return (
    <div className="flex flex-col gap-3" data-testid="remote-bible">
      <select value={version} onChange={(e) => setVersion(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-2 px-2 text-[14px]" aria-label={t("bible.version")}>
        {catalog.versions.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
      <SearchBox value={ref} onChange={setRef} placeholder={t("remote.bibleRef")} onEnter={() => ref.trim() && onOpen(ref.trim(), version)} />
      {book === null ? (
        <div className="grid grid-cols-3 gap-1.5">
          {BOOKS.map((b) =>
            shape && !shape[b.index]?.length ? null : (
              <button key={b.index} onClick={() => setBook(b.index)} className="truncate rounded-lg bg-surface-2 px-2 py-2.5 text-[13px] active:bg-surface" data-testid="remote-book">
                {bookName(b.index, lang)}
              </button>
            ),
          )}
        </div>
      ) : (
        <div>
          <button onClick={() => setBook(null)} className="mb-2 flex items-center gap-1 text-[13px] text-muted">
            <ChevronLeft className="size-4" /> {bookName(book, lang)}
          </button>
          {!shape ? <Loader2 className="mx-auto size-5 animate-spin text-muted" /> : null}
          <div className="grid grid-cols-6 gap-1.5">
            {(shape?.[book] ?? []).map((_, i) => (
              <button
                key={i}
                onClick={() => onOpen(`${bookName(book, lang)} ${i + 1}`, version)}
                className="rounded-lg bg-surface-2 py-3 text-[14px] font-medium tabular-nums active:bg-surface"
                data-testid="remote-chapter"
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-muted">{t("remote.chapterHint")}</p>
        </div>
      )}
    </div>
  );
}

/** Diapositivas de lo abierto: tocar una la proyecta. */
function SlidesView({ state, data, error, onBack, onFire }: { state: LiveState; data: RemoteSlides | null; error?: boolean; onBack: () => void; onFire: (i: number) => void }) {
  const { t } = useI18n();
  const liveIndex = data && state.nav?.key === data.key ? state.nav.index : -1;
  return (
    <div data-testid="remote-slides">
      <div className="mb-3 flex items-center gap-2">
        <button onClick={onBack} className="grid size-9 place-items-center rounded-full bg-surface-2" aria-label={t("remote.back")}>
          <ChevronLeft className="size-5" />
        </button>
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{data?.title ?? "…"}</p>
        {data ? <span className="text-[12px] text-muted tabular-nums">{data.slides.length}</span> : null}
      </div>
      {error ? <p className="py-6 text-center text-[13px] text-muted">{t("remote.slidesEmpty")}</p> : null}
      {!data && !error ? <Loader2 className="mx-auto mt-6 size-6 animate-spin text-muted" /> : null}
      <div className="grid grid-cols-2 gap-2.5">
        {data?.slides.map((slide, i) => (
          <button key={slide.id} onClick={() => onFire(i)} className="text-left" data-testid="remote-slide" data-live={i === liveIndex ? "true" : undefined}>
            <span className={cn("block overflow-hidden rounded-lg ring-2 transition", i === liveIndex ? "ring-[#ff9f0a]" : "ring-transparent")}>
              <SlideRenderer slide={slide} brand={state.brand} stillBackground />
            </span>
            <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
              <span className="tabular-nums">{i + 1}</span>
              {slide.label ? <span className="truncate">{slide.label}</span> : null}
              {i === liveIndex ? <span className="ml-auto font-semibold text-[#ff9f0a]">{t("remote.onAir")}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function BackgroundsTab({ catalog, current, onPick }: { catalog: RemoteCatalog; current: Background | null; onPick: (bg: Background | null) => void }) {
  const { t } = useI18n();
  const [cat, setCat] = useState<GalleryCategory>("worship");
  const base = baseOf(current);
  const presets = useMemo(() => GALLERY.filter((g) => g.category === cat), [cat]);
  const pick = (bg: Exclude<Background, { kind: "layers" }>) => onPick(base?.id === bg.id ? null : bg);
  return (
    <div className="flex flex-col gap-1" data-testid="remote-backgrounds">
      <button onClick={() => onPick(null)} className="mb-1 flex h-10 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-[13px] text-muted">
        <X className="size-4" /> {t("present.clearBg")}
      </button>

      {catalog.media.length + catalog.loops.length > 0 ? (
        <>
          <Heading>{t("remote.myBackgrounds")}</Heading>
          <Grid>
            {catalog.loops.map((l) => (
              <Tile key={l.id} on={base?.id === l.id} name={l.name} onClick={() => pick({ kind: "loop", id: l.id, name: l.name, loop: l.config })}>
                <LoopCanvas config={l.config} still maxWidth={200} className="absolute inset-0" />
              </Tile>
            ))}
            {catalog.media.map((m) => (
              <Tile key={m.id} on={base?.id === m.id} name={m.name} onClick={() => pick({ kind: "media", id: m.id, name: m.name, mediaType: m.type })}>
                <MediaThumb id={m.id} />
              </Tile>
            ))}
          </Grid>
        </>
      ) : null}

      <Heading
        right={
          <select value={cat} onChange={(e) => setCat(e.target.value as GalleryCategory)} className="h-8 rounded-md border border-border bg-surface-2 px-1.5 text-[12px]" aria-label={t("scene.category")}>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`cine.cat.${c}` as MessageKey)}
              </option>
            ))}
          </select>
        }
      >
        {t("scene.animated")}
      </Heading>
      <Grid>
        {presets.map((g) => {
          const name = t(`cine.p.${g.id}` as MessageKey);
          const id = `gallery:${g.id}`;
          return (
            <Tile key={g.id} on={base?.id === id} name={name} onClick={() => pick({ kind: "loop", id, name, loop: g.config })}>
              <LoopCanvas config={g.config} still maxWidth={200} className="absolute inset-0" />
            </Tile>
          );
        })}
      </Grid>

      <Heading>{t("scene.gradients")}</Heading>
      <div className="grid grid-cols-4 gap-1.5">
        {GRADIENTS.map((g) => {
          const name = t(`grad.${g.id}` as MessageKey);
          const on = base?.id === `grad:${g.id}`;
          return (
            <button
              key={g.id}
              aria-label={name}
              onClick={() => pick(gradientBackground(g, name))}
              className={cn("aspect-video rounded-md ring-1", on ? "ring-2 ring-[#ff9f0a]" : "ring-white/10")}
              style={{ background: g.css }}
              data-testid="remote-gradient"
            />
          );
        })}
      </div>
    </div>
  );
}

function Heading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-1 mt-3 flex items-center justify-between">
      <h3 className="label-tech">{children}</h3>
      {right}
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2">{children}</div>;
}

function Tile({ on, name, onClick, children }: { on: boolean; name: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="text-left" data-testid="remote-bg">
      <span className={cn("relative block aspect-video overflow-hidden rounded-lg bg-black ring-1", on ? "ring-2 ring-[#ff9f0a]" : "ring-white/10")}>{children}</span>
      <span className="mt-0.5 block truncate text-[11px] text-muted">{name}</span>
    </button>
  );
}

function MediaThumb({ id }: { id: string }) {
  const url = useMediaUrl(id, "thumb");
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null;
}
