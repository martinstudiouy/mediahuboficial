"use client";

import { Copy, MonitorPlay, PenLine, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { FloatingPanel, TransitionEditor } from "@/components/presenter/transition-editor";
import { ContextMenu } from "@/components/ui/context-menu";
import { cleanOverride, mergeTransition, type TransitionOverride } from "@/lib/live/transitions";
import { OperatorHelp } from "@/components/app-shell/help";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LibraryPanel } from "@/components/presenter/library-panel";
import { DockedCabin, LayoutMenu } from "@/components/presenter/cabin-layout";
import { Inspector } from "@/components/presenter/inspector";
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
import { ServiceDndProvider, ServiceDropArea } from "@/components/services/service-dnd";
import { useLive } from "@/lib/live/live-provider";
import type { RemoteCatalog, RemoteCommand, RemoteRequest, RemoteSlides, RemoteTarget } from "@/lib/live/types";
import { bibleShape, targetSlides } from "@/lib/live/remote-host";
import { useImportedVersions } from "@/lib/bible/imported";
import { BIBLE_VERSIONS } from "@/lib/bible/versions";
import { useLoops, useMediaList } from "@/lib/media/store";
import { seedSampleService } from "@/lib/onboarding/sample";
import { useCurrentService } from "@/lib/services/current";
import { useBrandKit } from "@/lib/brand/store";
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
  const { service, currentId, ready: currentReady, setCurrent, addItem, updateItem } = useCurrentService(wsId);
  const currentIdRef = useRef(currentId);
  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);
  const [prefs, setPrefs] = usePrefs(wsId);
  const live = useLive();
  const router = useRouter();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thumbSize, setThumbSize] = useState(220);
  const wide = useWide();
  const pending = useRef<"first" | "last" | number | null>(null);
  /** Canción o pasaje proyectado desde el control remoto sin estar en el servicio: siguiente/anterior lo recorren. */
  const adhocRef = useRef<RemoteSlides | null>(null);

  // Primer uso: un culto de ejemplo para entender cómo funciona (se puede borrar).
  useEffect(() => {
    if (!canOperate || services === undefined || services.length > 0) return;
    void seedSampleService(wsId, {
      service: t("sample.service"),
      welcome: t("sample.welcome"),
      worship: t("sample.worship"),
      word: t("sample.word"),
      closing: t("sample.closing"),
      thanks: t("sample.thanks"),
      deck: t("sample.deck"),
      deckTitle: t("sample.deckTitle"),
      deckBody: t("sample.deckBody"),
    // Si mientras tanto el operador ya agregó algo (y se creó un servicio), no lo pisa.
    }).then((id) => id && !currentIdRef.current && setCurrent(id));
  }, [canOperate, services, wsId, t, setCurrent]);

  // Si no hay servicio activo (o se borró), toma el más reciente. Espera a que cargue
  // el elegido: si no, pisaría el servicio que se abrió desde la página Servicios.
  useEffect(() => {
    if (currentReady && !service && services && services.length > 0) setCurrent(services[0].id);
  }, [currentReady, service, services, setCurrent]);

  const items = useMemo(() => service?.items ?? [], [service]);
  const playable = useMemo(() => items.filter((i) => i.kind !== "header"), [items]);
  const selectedItem: ServiceItem | null = playable.find((i) => i.id === selectedId) ?? playable[0] ?? null;
  const brandKit = useBrandKit(wsId);
  const slides = useItemSlides(selectedItem, songs, prefs.linesPerSlide, brandKit.church.showLicense ? brandKit.church.ccliLicense : "");
  const songMap = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  const itemTitle = selectedItem ? itemLabel(selectedItem, songMap, t("common.untitled")) : "";
  const pointerOnSelected = live.pointer.itemId !== null && live.pointer.itemId === selectedItem?.id;
  const liveIndex = pointerOnSelected ? live.pointer.index : -1;
  const nextIndex = pointerOnSelected ? (liveIndex + 1 < slides.length ? liveIndex + 1 : -1) : 0;

  // Sección del ítem al aire: el escenario puede mostrarla (nunca se proyecta).
  const { setSection } = live;
  const liveItemId = live.pointer.itemId;
  let sectionTitle: string | null = null;
  let sectionColor = "";
  for (let h = items.findIndex((i) => i.id === liveItemId); h >= 0; h--) {
    const it = items[h];
    if (it.kind === "header") {
      sectionTitle = it.title;
      sectionColor = it.color;
      break;
    }
  }
  useEffect(() => {
    setSection(sectionTitle === null ? null : { title: sectionTitle, color: sectionColor });
  }, [sectionTitle, sectionColor, setSection]);

  const fire = useCallback(
    (index: number) => {
      if (!selectedItem || !slides[index]) return;
      live.goLive(slides[index], { itemId: selectedItem.id, index }, {
        next: slides[index + 1] ?? null,
        nav: { title: itemTitle, index, total: slides.length, key: selectedItem.id },
      });
    },
    [selectedItem, slides, live, itemTitle],
  );

  const fireAdhoc = useCallback(
    (index: number) => {
      const a = adhocRef.current;
      if (!a || !a.slides[index]) return;
      live.goLive(a.slides[index], { itemId: a.key, index }, { next: a.slides[index + 1] ?? null, nav: { title: a.title, index, total: a.slides.length, key: a.key } });
    },
    [live],
  );
  const pointerItemId = live.pointer.itemId;

  // Al cambiar de ítem con las flechas, sale al aire la primera (o última) diapositiva cuando carga.
  useEffect(() => {
    if (!pending.current || !selectedItem || slides.length === 0) return;
    if (!slides[0].id.startsWith(selectedItem.id)) return;
    const index = typeof pending.current === "number" ? Math.min(pending.current, slides.length - 1) : pending.current === "first" ? 0 : slides.length - 1;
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
    if (adhocRef.current && pointerItemId === adhocRef.current.key) return fireAdhoc(live.pointer.index + 1);
    if (!selectedItem) return;
    if (!pointerOnSelected) return fire(0);
    const i = live.pointer.index + 1;
    if (i < slides.length) fire(i);
    else goToItem(1);
  }, [selectedItem, pointerOnSelected, slides, live.pointer.index, goToItem, fire, pointerItemId, fireAdhoc]);

  const prev = useCallback(() => {
    if (adhocRef.current && pointerItemId === adhocRef.current.key) return fireAdhoc(live.pointer.index - 1);
    if (!selectedItem || !pointerOnSelected) return;
    const i = live.pointer.index - 1;
    if (i >= 0) fire(i);
    else goToItem(-1);
  }, [selectedItem, pointerOnSelected, live.pointer.index, goToItem, fire, pointerItemId, fireAdhoc]);

  // Control remoto: siguiente, anterior, ir a una diapositiva de cualquier ítem, canción o pasaje.
  const { setCommandHandler, setRequestHandler } = live;
  const imported = useImportedVersions(wsId);
  const loops = useLoops(wsId);
  const mediaList = useMediaList(wsId);
  const ccli = brandKit.church.showLicense ? brandKit.church.ccliLicense : "";
  const slideCtx = useMemo(
    () => ({
      service: service ?? null,
      songs: songMap,
      opts: { maxLines: prefs.linesPerSlide, locale, ccliLicense: ccli },
      label: (item: ServiceItem) => itemLabel(item, songMap, t("common.untitled")),
    }),
    [service, songMap, prefs.linesPerSlide, locale, ccli, t],
  );
  const fireTarget = useCallback(
    async (target: RemoteTarget, index: number) => {
      if (target.kind === "item") {
        const item = playable.find((i) => i.id === target.itemId);
        if (!item) return;
        if (item.id === selectedItem?.id && slides.length > 0) return fire(Math.min(index, slides.length - 1));
        pending.current = index;
        setSelectedId(item.id);
        return;
      }
      const data = await targetSlides(target, slideCtx);
      if (!data || data.slides.length === 0) return;
      adhocRef.current = data;
      fireAdhoc(Math.min(index, data.slides.length - 1));
    },
    [playable, selectedItem, slides, fire, slideCtx, fireAdhoc],
  );
  useEffect(() => {
    setCommandHandler((cmd: RemoteCommand) => {
      if (cmd.action === "next") next();
      else if (cmd.action === "prev") prev();
      else if (cmd.action === "goto") fire(cmd.index);
      else if (cmd.action === "fire") void fireTarget(cmd.target, cmd.index);
      else if (cmd.action === "service" && services?.some((s) => s.id === cmd.serviceId)) setCurrent(cmd.serviceId);
    });
    return () => setCommandHandler(null);
  }, [setCommandHandler, next, prev, fire, fireTarget, services, setCurrent]);
  useEffect(() => {
    setRequestHandler(async (req: RemoteRequest) => {
      if (req.kind === "slides") return targetSlides(req.target, slideCtx);
      if (req.kind === "bible") return bibleShape(req.versionId);
      const catalog: RemoteCatalog = {
        workspaceId: wsId,
        services: (services ?? []).map((s) => ({ id: s.id, title: s.title || t("common.untitled"), startsAt: s.starts_at })),
        serviceId: service?.id ?? null,
        items: items.map((i) => ({ id: i.id, kind: i.kind, title: slideCtx.label(i), color: i.kind === "header" ? i.color : undefined })),
        songs: (songs ?? []).map((s) => ({ id: s.id, title: s.title, author: s.author })),
        versions: [...BIBLE_VERSIONS.filter((v) => v.bundled), ...imported].map((v) => ({ id: v.id, name: v.name })),
        bibleVersion: prefs.bibleVersion,
        loops: (loops ?? []).map((l) => ({ id: l.id, name: l.name, config: l.config })),
        media: (mediaList ?? []).map((m) => ({ id: m.id, name: m.name, type: m.type })),
      };
      return catalog;
    });
    return () => setRequestHandler(null);
  }, [setRequestHandler, slideCtx, wsId, services, service, items, songs, imported, prefs.bibleVersion, loops, mediaList, t]);

  // Atajos de teclado del operador.
  useEffect(() => {
    // Una ventana se cierra con Esc antes de que llegue acá: se mira si estaba abierta al empezar
    // la tecla (fase de captura), así cerrar un diálogo no limpia la salida.
    let dialogAtKeydown = false;
    const onCapture = () => {
      dialogAtKeydown = Boolean(document.querySelector("[role=dialog]"));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return;
      if (dialogAtKeydown || document.querySelector("[role=dialog]")) return;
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
    window.addEventListener("keydown", onCapture, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onCapture, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [next, prev, live]);

  // Transición por ítem o por diapositiva.
  const [trPanel, setTrPanel] = useState<{ x: number; y: number; slideId: string | null } | null>(null);
  const [slideMenu, setSlideMenu] = useState<{ index: number; x: number; y: number } | null>(null);
  const closeTrPanel = useCallback(() => setTrPanel(null), []);
  const closeSlideMenu = useCallback(() => setSlideMenu(null), []);
  const saveTransition = (itemId: string, slideId: string | null, o: TransitionOverride) =>
    updateItem(itemId, (item) => {
      const clean = cleanOverride(o);
      if (!slideId) return { ...item, transition: clean };
      const per = { ...item.slide_transitions };
      if (clean) per[slideId] = clean;
      else delete per[slideId];
      return { ...item, slide_transitions: Object.keys(per).length ? per : undefined };
    });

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

  /** Desde la biblioteca (arrastrar o "Agregar en…"): en un lugar exacto; el aviso con "Deshacer" lo muestra el contexto. */
  const onInsert = async (item: ServiceItem, index?: number) => {
    const s = await addItem(item, t("services.defaultTitle"), index);
    if (item.kind !== "header") setSelectedId(item.id);
    return s.id;
  };

  const duplicateService = async () => {
    if (!service) return;
    const start = service.starts_at ? new Date(new Date(service.starts_at).getTime() + 7 * 86_400_000).toISOString() : null;
    const copy = newService(wsId, {
      title: `${service.title || t("common.untitled")} (${t("services.copySuffix")})`,
      starts_at: start,
      items: service.items.map((i) => ({ ...i, id: uid() })),
      notes: service.notes,
    });
    await insertRecord("services", copy);
    setCurrent(copy.id);
    toast(t("services.duplicated"));
  };

  const addHeader = () => {
    const used = items.filter((i) => i.kind === "header").length;
    void onAdd({ id: uid(), kind: "header", title: t("present.newHeader"), color: HEADER_COLORS[used % HEADER_COLORS.length], duration_sec: 0 });
  };

  // Sección a la que pertenece el ítem elegido (para el inspector).
  let selSection: { title: string; color: string } | null = null;
  for (let h = items.findIndex((i) => i.id === selectedItem?.id); h >= 0; h--) {
    const it = items[h];
    if (it.kind === "header") {
      selSection = { title: it.title, color: it.color };
      break;
    }
  }

  const openItemTransition = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTrPanel({ x: Math.min(r.left, window.innerWidth - 340), y: r.bottom + 6, slideId: null });
  };

  const servicePanel = (
    <>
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
          <>
            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={addHeader} title={t("present.addHeaderHint")} aria-label={t("present.addHeader")}>
              <Plus /> <span className="hidden text-[12px] xl:inline">{t("services.section")}</span>
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={() => void duplicateService()} title={t("services.duplicate")} aria-label={t("services.duplicate")}>
              <Copy />
            </Button>
          </>
        ) : null}
        {!service && canOperate ? (
          <Button size="icon-sm" variant="ghost" onClick={() => void createService()} aria-label={t("services.new")}>
            <Plus />
          </Button>
        ) : null}
      </div>
      <div className="flex h-7 shrink-0 items-center justify-between border-b border-border bg-surface px-3">
        <span className="label-tech">{t("present.playlist", { n: playable.length })}</span>
        {service ? <span className="text-[11px] text-muted tabular-nums">{formatDuration(totalDuration(service))}</span> : null}
      </div>
      <ServiceDropArea className="min-h-0 flex-1 overflow-y-auto bg-surface" data-tour="service">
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
      </ServiceDropArea>
    </>
  );

  const slidesPanel = (
    <>
      <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border bg-surface px-3 py-1.5">
        <h1 className="truncate text-[14px] font-semibold">{itemTitle || t("present.slidesOf")}</h1>
        {slides.length ? <span className="text-[11px] text-muted tabular-nums">{slides.length}</span> : null}
        {selectedItem && canOperate ? (
          <button
            type="button"
            onClick={(e) => openItemTransition(e.currentTarget)}
            className={cn(
              "press flex h-7 items-center gap-1.5 rounded-full px-2 text-[11px]",
              selectedItem.transition ? "bg-accent/20 text-fg ring-1 ring-accent/60" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
            aria-label={t("tr.item")}
            title={t("tr.item")}
          >
            <Sparkles className="size-3.5" />
            {selectedItem.transition?.kind ? t(`tr.k.${selectedItem.transition.kind}`) : t("tr.title")}
          </button>
        ) : null}
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <GroupChips slides={slides} onPick={fire} activeIndex={liveIndex} />
          {wide ? <LayoutMenu /> : null}
        </div>
      </div>
      <div className="bg-grid min-h-0 flex-1 overflow-y-auto p-4" data-tour="slides">
        <SlideGrid
          slides={slides}
          brand={live.state.brand}
          background={live.state.background}
          liveIndex={liveIndex}
          nextIndex={nextIndex}
          size={thumbSize}
          onSize={setThumbSize}
          onFire={fire}
          customTransitions={selectedItem?.slide_transitions}
          onSlideMenu={canOperate ? (index, x, y) => setSlideMenu({ index, x, y }) : undefined}
        />
      </div>
    </>
  );

  const inspectorPanel = (
    <Inspector
      item={selectedItem}
      title={itemTitle}
      section={selSection}
      slides={slides.length}
      liveIndex={liveIndex}
      canEdit={canOperate}
      onDuration={(sec) => selectedItem && void updateItem(selectedItem.id, (item) => ({ ...item, duration_sec: sec }))}
      onTransition={openItemTransition}
    />
  );

  const outputPanel = (
    <OutputPanel onPrev={prev} onNext={next} canPrev={pointerOnSelected || Boolean(live.state.rotation)} canNext={Boolean(selectedItem) || Boolean(live.state.rotation)} />
  );

  const libraryPanel = (
    <LibraryPanel
      workspaceId={wsId}
      songs={songs}
      bibleVersion={prefs.bibleVersion}
      onBibleVersion={(id) => setPrefs({ bibleVersion: id })}
      linesPerSlide={prefs.linesPerSlide}
      onAdd={(item) => void onAdd(item)}
      canEdit={canOperate}
    />
  );

  return (
    <ServiceDndProvider service={service} onInsert={onInsert}>
    <div className="h-full min-h-0 bg-bg">
      {wide ? (
        <DockedCabin service={servicePanel} slides={slidesPanel} inspector={inspectorPanel} output={outputPanel} library={libraryPanel} />
      ) : (
        // Pantallas chicas: los paneles se apilan y la página se desplaza.
        <div className="flex h-full flex-col overflow-y-auto">
          <section className="flex h-[420px] shrink-0 flex-col border-b border-border bg-surface">{servicePanel}</section>
          <section className="flex min-h-[480px] shrink-0 flex-col">{slidesPanel}</section>
          <section className="flex shrink-0 flex-col border-t border-border bg-surface" data-tour="output">
            {outputPanel}
          </section>
          <section className="flex h-[420px] shrink-0 flex-col border-t border-border bg-surface">{libraryPanel}</section>
        </div>
      )}

      <OperatorHelp />

      {slideMenu && slides[slideMenu.index] ? (
        <ContextMenu
          x={slideMenu.x}
          y={slideMenu.y}
          onClose={closeSlideMenu}
          entries={[
            { label: t("media.goLive"), icon: <MonitorPlay className="size-4" />, onSelect: () => fire(slideMenu.index) },
            ...(selectedItem?.kind === "song"
              ? [{ label: t("style.editInEditor"), icon: <PenLine className="size-4" />, onSelect: () => router.push(`/app/letras?id=${selectedItem.song_id}&slide=${slideMenu.index}`) }]
              : []),
            {
              label: t("tr.slideMenu"),
              icon: <Sparkles className="size-4" />,
              onSelect: () => setTrPanel({ x: slideMenu.x, y: slideMenu.y, slideId: slides[slideMenu.index].id }),
            },
          ]}
        />
      ) : null}
      {trPanel && selectedItem ? (
        <FloatingPanel x={trPanel.x} y={trPanel.y} onClose={closeTrPanel} label={trPanel.slideId ? t("tr.slide") : t("tr.item")}>
          <TransitionEditor
            mode="override"
            advanced={live.state.transitionsAdvanced}
            value={(trPanel.slideId ? selectedItem.slide_transitions?.[trPanel.slideId] : selectedItem.transition) ?? {}}
            inherited={trPanel.slideId ? mergeTransition(live.state.transition, selectedItem.transition) : live.state.transition}
            onChange={(o) => void saveTransition(selectedItem.id, trPanel.slideId, o)}
          />
        </FloatingPanel>
      ) : null}
    </div>
    </ServiceDndProvider>
  );
}

/** La cabina acoplable necesita espacio: en pantallas chicas los paneles se apilan. */
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}
