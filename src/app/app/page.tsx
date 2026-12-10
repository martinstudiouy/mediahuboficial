"use client";

import { ChevronDown, ChevronUp, Heading, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LibraryPanel } from "@/components/presenter/library-panel";
import { MediaBin } from "@/components/presenter/media-bin";
import { OutputPanel } from "@/components/presenter/output-panel";
import { GroupChips, SlideGrid } from "@/components/presenter/slide-grid";
import { itemLabel, Playlist, totalDuration } from "@/components/services/playlist";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useItemSlides, usePrefs, useServices, useSongs } from "@/lib/db/hooks";
import { insertRecord, newService } from "@/lib/db/repo";
import type { ServiceItem } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import type { RemoteCommand } from "@/lib/live/types";
import { useCurrentService } from "@/lib/services/current";
import { HEADER_COLORS } from "@/lib/songs/colors";
import { cn, formatDuration, isEditableTarget, uid } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

export default function OperatorPage() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { current, canOperate } = useWorkspace();
  const wsId = current!.id;
  const songs = useSongs(wsId);
  const services = useServices(wsId);
  const { service, setCurrent, addItem } = useCurrentService(wsId);
  const [prefs, setPrefs] = usePrefs(wsId);
  const live = useLive();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thumbSize, setThumbSize] = useState(220);
  const [binOpen, setBinOpen] = useState(true);
  const pending = useRef<"first" | "last" | null>(null);

  // Si no hay servicio activo, toma el más reciente.
  useEffect(() => {
    if (!service && services && services.length > 0) setCurrent(services[0].id);
  }, [service, services, setCurrent]);

  const items = useMemo(() => service?.items ?? [], [service]);
  const playable = useMemo(() => items.filter((i) => i.kind !== "header"), [items]);
  const selectedItem: ServiceItem | null = playable.find((i) => i.id === selectedId) ?? playable[0] ?? null;
  const slides = useItemSlides(selectedItem, songs, prefs.linesPerSlide);
  const songMap = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  const itemTitle = selectedItem ? itemLabel(selectedItem, songMap, t("common.untitled")) : "";
  const pointerOnSelected = live.pointer.itemId !== null && live.pointer.itemId === selectedItem?.id;
  const liveIndex = pointerOnSelected ? live.pointer.index : -1;
  const nextIndex = pointerOnSelected ? (liveIndex + 1 < slides.length ? liveIndex + 1 : -1) : 0;

  const fire = useCallback(
    (index: number) => {
      if (!selectedItem || !slides[index]) return;
      live.goLive(slides[index], { itemId: selectedItem.id, index }, {
        next: slides[index + 1] ?? null,
        nav: { title: itemTitle, index, total: slides.length },
      });
    },
    [selectedItem, slides, live, itemTitle],
  );

  // Al cambiar de ítem con las flechas, sale al aire la primera (o última) diapositiva cuando carga.
  useEffect(() => {
    if (!pending.current || !selectedItem || slides.length === 0) return;
    if (!slides[0].id.startsWith(selectedItem.id)) return;
    const index = pending.current === "first" ? 0 : slides.length - 1;
    pending.current = null;
    fire(index);
  }, [slides, selectedItem, fire]);

  const goToItem = useCallback(
    (offset: 1 | -1) => {
      if (!selectedItem) return;
      const idx = playable.findIndex((i) => i.id === selectedItem.id);
      const nextItem = playable[idx + offset];
      if (!nextItem) return;
      pending.current = offset === 1 ? "first" : "last";
      setSelectedId(nextItem.id);
    },
    [playable, selectedItem],
  );

  const next = useCallback(() => {
    if (!selectedItem) return;
    if (!pointerOnSelected) return fire(0);
    const i = live.pointer.index + 1;
    if (i < slides.length) fire(i);
    else goToItem(1);
  }, [selectedItem, pointerOnSelected, slides, live.pointer.index, goToItem, fire]);

  const prev = useCallback(() => {
    if (!selectedItem || !pointerOnSelected) return;
    const i = live.pointer.index - 1;
    if (i >= 0) fire(i);
    else goToItem(-1);
  }, [selectedItem, pointerOnSelected, live.pointer.index, goToItem, fire]);

  // Control remoto: siguiente, anterior e ir a una diapositiva.
  const { setCommandHandler } = live;
  useEffect(() => {
    setCommandHandler((cmd: RemoteCommand) => {
      if (cmd.action === "next") next();
      else if (cmd.action === "prev") prev();
      else if (cmd.action === "goto") fire(cmd.index);
    });
    return () => setCommandHandler(null);
  }, [setCommandHandler, next, prev, fire]);

  // Atajos de teclado del operador.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      switch (e.key) {
        case " ":
        case "ArrowRight":
        case "ArrowDown":
        case "PageDown":
          e.preventDefault();
          next();
          break;
        case "ArrowLeft":
        case "ArrowUp":
        case "PageUp":
          e.preventDefault();
          prev();
          break;
        case "b":
        case "B":
          live.toggleBlackout();
          break;
        case "l":
        case "L":
          live.toggleLogo();
          break;
        case "c":
        case "C":
          live.toggleClear();
          break;
        case "Escape":
          live.clearAll();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, live]);

  const createService = async () => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const s = newService(wsId, { title: t("services.defaultTitle"), starts_at: start.toISOString() });
    await insertRecord("services", s);
    setCurrent(s.id);
  };

  const onAdd = async (item: ServiceItem) => {
    await addItem(item, t("services.defaultTitle"));
    if (item.kind !== "header") setSelectedId(item.id);
    toast(t("services.added"));
  };

  const addHeader = () => {
    const used = items.filter((i) => i.kind === "header").length;
    void onAdd({ id: uid(), kind: "header", title: t("present.newHeader"), color: HEADER_COLORS[used % HEADER_COLORS.length], duration_sec: 0 });
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 overflow-y-auto bg-bg lg:grid-cols-[264px_minmax(0,1fr)_340px] lg:overflow-hidden">
      {/* Izquierda: servicio + biblioteca */}
      <aside className="flex min-h-[520px] flex-col border-border lg:min-h-0 lg:border-r">
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border bg-surface px-2">
          <Select
            value={service?.id ?? ""}
            onChange={(e) => (e.target.value === "__new" ? void createService() : setCurrent(e.target.value))}
            className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1 text-[13px] font-semibold"
            aria-label={t("nav.services")}
          >
            {!service ? <option value="">{t("services.noService")}</option> : null}
            {(services ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.title || t("common.untitled")}
                {s.starts_at ? ` · ${new Date(s.starts_at).toLocaleDateString(locale, { day: "numeric", month: "short" })}` : ""}
              </option>
            ))}
            {canOperate ? <option value="__new">+ {t("services.new")}</option> : null}
          </Select>
          {canOperate && service ? (
            <Button size="icon-sm" variant="ghost" onClick={addHeader} title={t("present.addHeader")} aria-label={t("present.addHeader")}>
              <Heading />
            </Button>
          ) : null}
          {!service && canOperate ? (
            <Button size="icon-sm" variant="ghost" onClick={() => void createService()} aria-label={t("services.new")}>
              <Plus />
            </Button>
          ) : null}
        </div>
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-border bg-surface px-3">
          <span className="label-tech">{t("present.playlist", { n: playable.length })}</span>
          {service ? <span className="font-mono text-[10.5px] text-muted tabular-nums">{formatDuration(totalDuration(service))}</span> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-surface">
          {service ? (
            <Playlist
              service={service}
              songs={songs}
              selectedId={selectedItem?.id ?? null}
              liveItemId={live.pointer.itemId}
              onSelect={(item) => setSelectedId(item.id)}
              editable={canOperate}
            />
          ) : (
            <p className="px-3 py-8 text-center text-sm text-muted">{t("services.noService")}</p>
          )}
        </div>
        <div className="flex h-[44%] min-h-[240px] flex-col border-t border-border bg-surface">
          <LibraryPanel
            songs={songs}
            bibleVersion={prefs.bibleVersion}
            onBibleVersion={(id) => setPrefs({ bibleVersion: id })}
            linesPerSlide={prefs.linesPerSlide}
            onAdd={(item) => void onAdd(item)}
            canEdit={canOperate}
          />
        </div>
      </aside>

      {/* Centro: diapositivas + bandeja de medios */}
      <section className="flex min-h-[560px] min-w-0 flex-col lg:min-h-0">
        <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border bg-surface px-3 py-1.5">
          <h1 className="truncate text-[14px] font-semibold">{itemTitle || t("present.slidesOf")}</h1>
          {slides.length ? <span className="font-mono text-[11px] text-muted tabular-nums">{slides.length}</span> : null}
          <div className="ml-auto min-w-0">
            <GroupChips slides={slides} onPick={fire} activeIndex={liveIndex} />
          </div>
        </div>
        <div className="bg-grid min-h-0 flex-1 overflow-y-auto p-4">
          <SlideGrid
            slides={slides}
            theme={live.state.theme}
            background={live.state.background}
            liveIndex={liveIndex}
            nextIndex={nextIndex}
            size={thumbSize}
            onSize={setThumbSize}
            onFire={fire}
          />
        </div>
        <div className={cn("shrink-0 border-t border-border bg-surface", binOpen ? "h-[196px]" : "h-9")}>
          <div className="relative h-full">
            <button
              className="absolute right-2 top-1.5 z-10 p-1 text-muted hover:text-fg"
              onClick={() => setBinOpen((o) => !o)}
              aria-label={binOpen ? "Ocultar medios" : "Mostrar medios"}
            >
              {binOpen ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
            </button>
            <div className={cn("h-full pr-8", !binOpen && "overflow-hidden")}>
              <MediaBin workspaceId={wsId} />
            </div>
          </div>
        </div>
      </section>

      {/* Derecha: salida */}
      <aside className="flex min-h-0 flex-col border-border bg-surface lg:border-l">
        <OutputPanel onPrev={prev} onNext={next} canPrev={pointerOnSelected || Boolean(live.state.rotation)} canNext={Boolean(selectedItem) || Boolean(live.state.rotation)} />
      </aside>
    </div>
  );
}
