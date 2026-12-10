"use client";

import { ChevronLeft, ChevronRight, Eraser, Image as ImageIcon, Plus, Square, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LibraryPanel } from "@/components/presenter/library-panel";
import { SlideRenderer } from "@/components/presenter/slide-renderer";
import { Playlist, totalDuration } from "@/components/services/playlist";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Kbd, Panel, PanelHeader } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useItemSlides, usePrefs, useServices, useSongs } from "@/lib/db/hooks";
import { insertRecord, newService } from "@/lib/db/repo";
import type { ServiceItem } from "@/lib/db/types";
import { useI18n } from "@/lib/i18n";
import { useLive } from "@/lib/live/live-provider";
import { useCurrentService } from "@/lib/services/current";
import { cn, formatDuration, isEditableTarget } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

export default function OperatorPage() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { current, canOperate, plan } = useWorkspace();
  const wsId = current!.id;
  const songs = useSongs(wsId);
  const services = useServices(wsId);
  const { service, setCurrent, addItem } = useCurrentService(wsId);
  const [prefs, setPrefs] = usePrefs(wsId);
  const live = useLive();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pending = useRef<"first" | "last" | null>(null);

  // Si no hay servicio activo, toma el más reciente.
  useEffect(() => {
    if (!service && services && services.length > 0) setCurrent(services[0].id);
  }, [service, services, setCurrent]);

  const items = useMemo(() => service?.items ?? [], [service]);
  const selectedItem: ServiceItem | null = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const slides = useItemSlides(selectedItem, songs, prefs.linesPerSlide);
  const pointerOnSelected = live.pointer.itemId !== null && live.pointer.itemId === selectedItem?.id;

  // Al cambiar de ítem con las flechas, sale al aire la primera (o última) diapositiva cuando carga.
  useEffect(() => {
    if (!pending.current || !selectedItem || slides.length === 0) return;
    if (!slides[0].id.startsWith(selectedItem.id)) return;
    const index = pending.current === "first" ? 0 : slides.length - 1;
    pending.current = null;
    live.goLive(slides[index], { itemId: selectedItem.id, index });
  }, [slides, selectedItem, live]);

  const goToItem = useCallback(
    (offset: 1 | -1) => {
      if (!selectedItem) return;
      const idx = items.findIndex((i) => i.id === selectedItem.id);
      const nextItem = items[idx + offset];
      if (!nextItem) return;
      pending.current = offset === 1 ? "first" : "last";
      setSelectedId(nextItem.id);
    },
    [items, selectedItem],
  );

  const next = useCallback(() => {
    if (!selectedItem) return;
    if (!pointerOnSelected) {
      if (slides[0]) live.goLive(slides[0], { itemId: selectedItem.id, index: 0 });
      return;
    }
    const i = live.pointer.index + 1;
    if (i < slides.length) live.goLive(slides[i], { itemId: selectedItem.id, index: i });
    else goToItem(1);
  }, [selectedItem, pointerOnSelected, slides, live, goToItem]);

  const prev = useCallback(() => {
    if (!selectedItem || !pointerOnSelected) return;
    const i = live.pointer.index - 1;
    if (i >= 0) live.goLive(slides[i], { itemId: selectedItem.id, index: i });
    else goToItem(-1);
  }, [selectedItem, pointerOnSelected, slides, live, goToItem]);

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

  const previewSlide = !pointerOnSelected ? (slides[0] ?? null) : (slides[live.pointer.index + 1] ?? null);

  const createService = async () => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const s = newService(wsId, { title: t("services.defaultTitle"), starts_at: start.toISOString() });
    await insertRecord("services", s);
    setCurrent(s.id);
  };

  const onAdd = async (item: ServiceItem) => {
    await addItem(item, t("services.defaultTitle"));
    setSelectedId(item.id);
    toast(t("services.added"));
  };

  return (
    <div className="bg-grid grid h-full min-h-0 grid-cols-1 gap-2 overflow-y-auto p-2 lg:grid-cols-[280px_minmax(0,1fr)_minmax(320px,400px)] lg:overflow-hidden">
      {/* Biblioteca */}
      <Panel className="flex min-h-[320px] flex-col overflow-hidden lg:min-h-0">
        <PanelHeader title={t("present.library")} />
        <LibraryPanel
          songs={songs}
          bibleVersion={prefs.bibleVersion}
          onBibleVersion={(id) => setPrefs({ bibleVersion: id })}
          linesPerSlide={prefs.linesPerSlide}
          onAdd={(item) => void onAdd(item)}
          canEdit={canOperate}
        />
      </Panel>

      {/* Servicio + diapositivas */}
      <div className="flex min-h-0 flex-col gap-2">
        <Panel className="flex max-h-[45%] min-h-[180px] flex-col overflow-hidden">
          <div className="flex h-11 items-center gap-2 border-b border-border px-2">
            <Select
              value={service?.id ?? ""}
              onChange={(e) => (e.target.value === "__new" ? void createService() : setCurrent(e.target.value))}
              className="font-display h-8 max-w-80 border-transparent bg-transparent text-base"
              aria-label={t("nav.services")}
            >
              {!service ? <option value="">{t("services.noService")}</option> : null}
              {(services ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title || t("common.untitled")}
                  {s.starts_at ? ` · ${new Date(s.starts_at).toLocaleDateString(locale)}` : ""}
                </option>
              ))}
              {canOperate ? <option value="__new">+ {t("services.new")}</option> : null}
            </Select>
            {service ? (
              <span className="label-tech ml-auto tabular-nums">
                {t("services.total")}: {formatDuration(totalDuration(service))}
              </span>
            ) : null}
            {!service && canOperate ? (
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void createService()}>
                <Plus /> {t("services.new")}
              </Button>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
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
        </Panel>

        <Panel className="flex min-h-[240px] flex-1 flex-col overflow-hidden">
          <PanelHeader title={t("present.slidesOf")} />
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {slides.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">{t("present.noSlides")}</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
                {slides.map((slide, index) => {
                  const isLive = pointerOnSelected && live.pointer.index === index;
                  const isPreview = previewSlide?.id === slide.id;
                  return (
                    <button
                      key={slide.id}
                      onClick={() => selectedItem && live.goLive(slide, { itemId: selectedItem.id, index })}
                      className={cn(
                        "group overflow-hidden rounded-lg border-2 text-left transition-colors",
                        isLive ? "border-live" : isPreview ? "border-accent/70" : "border-transparent hover:border-border",
                      )}
                      aria-label={`${slide.label ?? ""} ${slide.lines.join(" ")}`}
                      aria-current={isLive ? "true" : undefined}
                    >
                      <SlideRenderer slide={slide} theme={live.state.theme} />
                      <div className="flex items-center justify-between bg-surface-2 px-2 py-1 text-[11px] text-muted">
                        <span className="truncate">{slide.label}</span>
                        <span className="font-mono tabular-nums">{index + 1}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* Vista previa y salida */}
      <div className="flex min-h-0 flex-col gap-2">
        <Panel className="overflow-hidden">
          <PanelHeader
            title={
              <span className="flex items-center gap-2">
                <span className="size-2 bg-accent" aria-hidden />
                PVW · {t("present.preview")}
              </span>
            }
          />
          <div className="p-3">
            <div className="overflow-hidden rounded-lg border border-border">
              <SlideRenderer slide={previewSlide} theme={live.state.theme} />
            </div>
          </div>
        </Panel>
        <Panel className="overflow-hidden">
          <PanelHeader
            title={
              <span className="flex items-center gap-2">
                <span className={cn("size-2", live.state.slide && !live.state.blackout ? "tally-blink bg-live" : "bg-muted/40")} aria-hidden />
                PGM · {t("present.live")}
              </span>
            }
          />
          <div className="space-y-3 p-3">
            <div className="overflow-hidden border-2 border-live">
              <SlideRenderer
                slide={live.state.slide}
                theme={live.state.theme}
                blackout={live.state.blackout}
                logo={live.state.logo}
                clearText={live.state.clearText}
                watermark={live.state.watermark}
                workspaceName={live.state.workspaceName}
                animate
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button variant={live.state.blackout ? "live" : "secondary"} onClick={live.toggleBlackout} aria-pressed={live.state.blackout}>
                <Square /> {t("present.black")} <Kbd>B</Kbd>
              </Button>
              <Button variant={live.state.logo ? "primary" : "secondary"} onClick={live.toggleLogo} aria-pressed={live.state.logo}>
                <ImageIcon /> {t("present.logo")} <Kbd>L</Kbd>
              </Button>
              <Button variant={live.state.clearText ? "primary" : "secondary"} onClick={live.toggleClear} aria-pressed={live.state.clearText}>
                <Eraser /> {t("present.clear")} <Kbd>C</Kbd>
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <Button onClick={prev} disabled={!pointerOnSelected}>
                <ChevronLeft /> {t("present.prev")}
              </Button>
              <Button variant="primary" onClick={next} disabled={!selectedItem}>
                {t("present.next")} <ChevronRight />
              </Button>
              <Button variant="ghost" size="icon" onClick={live.clearAll} aria-label="Esc" title="Esc">
                <X />
              </Button>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="flex items-center gap-1">
                <Kbd>Espacio</Kbd>/<Kbd>→</Kbd> {t("present.next")}
              </span>
              <span className="flex items-center gap-1">
                <Kbd>←</Kbd> {t("present.prev")}
              </span>
              <span className="flex items-center gap-1">
                <Kbd>Esc</Kbd> {t("present.clear")}
              </span>
              <span className="flex items-center gap-1">
                <Kbd>⌘K</Kbd>
              </span>
            </p>
            {plan === "free" ? <p className="text-xs text-muted">{t("present.watermark")}</p> : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
